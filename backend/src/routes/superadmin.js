import { Router } from 'express'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import { timingSafeEqual } from 'node:crypto'
import prisma from '../lib/prisma.js'
import { getLocalDateString } from '../utils/date.js'
import { logAuditAction } from '../utils/auditLogger.js'

import { verifyToken, requireSuperAdmin } from '../middleware/auth.js'
import { authLimiter } from '../middleware/security.js'

const router = Router()

// Apply rate limiting to all superadmin routes
router.use(authLimiter)

// POST /api/super/login
router.post('/login', async (req, res) => {
  const { password } = req.body || {}
  const configuredPassword = process.env.SUPER_ADMIN_PASSWORD

  if (!configuredPassword) {
    return res.status(503).json({ error: 'Super admin authentication is unavailable' })
  }
  if (typeof password !== 'string' || !password) {
    return res.status(400).json({ error: 'Password is required' })
  }

  const providedPassword = Buffer.from(password)
  const expectedPassword = Buffer.from(configuredPassword)
  const passwordsMatch = providedPassword.length === expectedPassword.length &&
    timingSafeEqual(providedPassword, expectedPassword)

  if (!passwordsMatch) {
    await logAuditAction({
      action: 'SUPERADMIN_LOGIN_FAILED',
      actorRole: 'superadmin',
      actorName: 'Super Admin',
      ipAddress: req.ip
    })
    return res.status(401).json({ error: 'ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ' })
  }

  await logAuditAction({
    action: 'SUPERADMIN_LOGIN_SUCCESS',
    actorRole: 'superadmin',
    actorName: 'Super Admin',
    ipAddress: req.ip
  })

  const token = jwt.sign({ role: 'superadmin' }, process.env.JWT_SECRET, { expiresIn: '7d' })
  res.json({ token, role: 'superadmin' })
})

// Super Admin notifications are separate from room-admin notifications.
// Each alert retains its source room so the inbox can supply useful context.
router.get('/notifications', [verifyToken, requireSuperAdmin], async (req, res) => {
  const take = Math.min(parseInt(req.query.limit || '30', 10) || 30, 50)
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: { recipientRole: 'superadmin' },
      orderBy: { createdAt: 'desc' },
      take,
      include: { room: { select: { name: true, code: true } } }
    }),
    prisma.notification.count({ where: { recipientRole: 'superadmin', readAt: null } })
  ])

  res.json({ items, unreadCount })
})

router.patch('/notifications/read-all', [verifyToken, requireSuperAdmin], async (_req, res) => {
  const result = await prisma.notification.updateMany({
    where: { recipientRole: 'superadmin', readAt: null },
    data: { readAt: new Date() }
  })
  res.json({ ok: true, count: result.count })
})

router.patch('/notifications/:id/read', [verifyToken, requireSuperAdmin], async (req, res) => {
  const existing = await prisma.notification.findFirst({
    where: { id: req.params.id, recipientRole: 'superadmin' },
    select: { id: true }
  })
  if (!existing) return res.status(404).json({ error: 'Notification not found' })

  const item = await prisma.notification.update({
    where: { id: existing.id },
    data: { readAt: new Date() }
  })
  res.json(item)
})

// Helper to compute logical status of a scanner session for Super Admin monitoring
function resolveScannerStatus(session, now = new Date()) {
  if (!session) return null
  if (['REJECTED', 'CANCELLED', 'EXPIRED'].includes(session.status)) {
    return session.status
  }
  if (now >= session.endTime) return 'EXPIRED'
  if (session.status === 'ACTIVE' || session.status === 'ACCEPTED') {
    if (now >= session.startTime) return 'ACTIVE'
    return 'ACCEPTED'
  }
  return 'PENDING'
}

// GET /api/super/rooms — all rooms with stats and scanner session info
router.get('/rooms', [verifyToken, requireSuperAdmin], async (req, res) => {
  const rooms = await prisma.room.findMany({
    include: { members: { select: { id: true, isAdmin: true } }, _count: { select: { members: true } } }
  })
  const now = new Date()
  const result = await Promise.all(rooms.map(async r => {
    const memberIds = r.members.map(m => m.id)
    const attendance = memberIds.length > 0
      ? await prisma.attendanceRecord.findMany({ where: { memberId: { in: memberIds } } })
      : []
    const present = attendance.filter(a => a.status === 'present').length
    const late = attendance.filter(a => a.status === 'late').length
    const absent = attendance.filter(a => a.status === 'absent').length
    const total = attendance.length

    // Fetch active or latest scanner session for this room
    const currentSession = await prisma.scannerSession.findFirst({
      where: { roomId: r.id },
      orderBy: { createdAt: 'desc' },
      include: {
        member: { select: { id: true, name: true, studentId: true, avatar: true, color: true } },
        admin: { select: { id: true, name: true } }
      }
    })

    const scannerInfo = currentSession ? {
      id: currentSession.id,
      primaryAdminName: currentSession.admin?.name || r.adminName || 'Admin',
      scannerMember: currentSession.member ? {
        id: currentSession.member.id,
        name: currentSession.member.name,
        studentId: currentSession.member.studentId,
        color: currentSession.member.color
      } : null,
      startTime: currentSession.startTime,
      endTime: currentSession.endTime,
      status: resolveScannerStatus(currentSession, now),
      createdAt: currentSession.createdAt,
      acceptedAt: currentSession.acceptedAt,
      cancelledAt: currentSession.cancelledAt,
      expiredAt: currentSession.expiredAt
    } : null

    return {
      id: r.id, code: r.code, name: r.name, adminName: r.adminName,
      memberCount: r._count.members,
      present, late, absent, total,
      attendRate: total ? Math.round((present + late) / total * 100) : 0,
      scannerSession: scannerInfo
    }
  }))
  res.json(result)
})

// POST /api/super/rooms — create room
router.post('/rooms', [verifyToken, requireSuperAdmin], async (req, res) => {
  const { code, name, adminPass, adminName } = req.body
  if (!code || !name || !adminPass) return res.status(400).json({ error: 'ກະລຸນາໃສ່ຂໍ້ມູນໃຫ້ຄົບ' })
  const roomCode = code.toUpperCase()
  const exists = await prisma.room.findUnique({ where: { code: roomCode } })
  if (exists) return res.status(409).json({ error: 'ລະຫັດຫ້ອງນີ້ມີຢູ່ແລ້ວ' })
  const hashedPass = await bcrypt.hash(adminPass, 10)
  
  const room = await prisma.$transaction(async tx => {
    const newRoom = await tx.room.create({ 
      data: { code: roomCode, name, adminPass: hashedPass, adminName: adminName || null } 
    })
    
    if (adminName && adminName.trim() !== '') {
      await tx.member.create({
        data: {
          studentId: 'ADMIN',
          name: adminName.trim(),
          password: await bcrypt.hash(adminPass, 10),
          status: 'approved',
          isAdmin: true,
          roomId: newRoom.id
        }
      })
    }
    return newRoom
  })

  await logAuditAction({
    action: 'CREATE_ROOM',
    actorRole: 'superadmin',
    actorName: 'Super Admin',
    details: { roomId: room.id, code: room.code, name: room.name, adminName },
    ipAddress: req.ip
  })

  res.status(201).json(room)
})

// PATCH /api/super/rooms/:id — edit room
router.patch('/rooms/:id', [verifyToken, requireSuperAdmin], async (req, res) => {
  const { name, adminPass, adminName } = req.body
  const data = {}
  if (name) data.name = name
  if (adminPass) data.adminPass = await bcrypt.hash(adminPass, 10)
  if (adminName !== undefined) data.adminName = adminName
  
  const room = await prisma.$transaction(async tx => {
    const updatedRoom = await tx.room.update({ where: { id: req.params.id }, data })
    
    if (adminName !== undefined) {
      const existingAdmin = await tx.member.findFirst({
        where: { roomId: req.params.id, isAdmin: true }
      })
      if (adminName.trim() === '') {
        if (existingAdmin) await tx.member.delete({ where: { id: existingAdmin.id } })
      } else {
        if (existingAdmin) {
          await tx.member.update({
            where: { id: existingAdmin.id },
            data: { name: adminName.trim() }
          })
        } else {
          await tx.member.create({
            data: {
              studentId: 'ADMIN',
              name: adminName.trim(),
              password: updatedRoom.adminPass,
              status: 'approved',
              isAdmin: true,
              roomId: updatedRoom.id
            }
          })
        }
      }
    }
    return updatedRoom
  })

  await logAuditAction({
    action: 'EDIT_ROOM',
    actorRole: 'superadmin',
    actorName: 'Super Admin',
    details: { roomId: room.id, code: room.code, updatedFields: Object.keys(data) },
    ipAddress: req.ip
  })
  
  res.json(room)
})

// DELETE /api/super/rooms/:id — delete room
router.delete('/rooms/:id', [verifyToken, requireSuperAdmin], async (req, res) => {
  const roomId = req.params.id
  const targetRoom = await prisma.room.findUnique({ where: { id: roomId }, select: { code: true, name: true } })

  await prisma.$transaction(async tx => {
    const members = await tx.member.findMany({ where: { roomId }, select: { id: true } })
    const memberIds = members.map(m => m.id)

    await tx.holiday.deleteMany({ where: { roomId } })
    await tx.qRToken.deleteMany({ where: { roomId } })
    await tx.headAttendance.deleteMany({ where: { roomId } })

    if (memberIds.length > 0) {
      await tx.attendanceRecord.deleteMany({ where: { memberId: { in: memberIds } } })
      await tx.member.deleteMany({ where: { roomId } })
    }

    await tx.room.delete({ where: { id: roomId } })
  })

  await logAuditAction({
    action: 'DELETE_ROOM',
    actorRole: 'superadmin',
    actorName: 'Super Admin',
    details: { roomId, code: targetRoom?.code, name: targetRoom?.name },
    ipAddress: req.ip
  })

  res.json({ ok: true })
})

// GET /api/super/overview — dashboard stats all rooms
router.get('/overview', [verifyToken, requireSuperAdmin], async (req, res) => {
  const rooms = await prisma.room.findMany({ select: { id: true, code: true, name: true } })
  const today = getLocalDateString()
  const monthPrefix = today.slice(0, 7)
  const result = await Promise.all(rooms.map(async r => {
    const members = await prisma.member.findMany({ where: { roomId: r.id }, select: { id: true } })
    const ids = members.map(m => m.id)
    if (!ids.length) return { ...r, memberCount: 0, todayPresent: 0, todayLate: 0, todayAbsent: 0, monthRate: 0 }
    const [todayRecs, monthRecs] = await Promise.all([
      prisma.attendanceRecord.findMany({ where: { memberId: { in: ids }, date: today } }),
      prisma.attendanceRecord.findMany({ where: { memberId: { in: ids }, date: { startsWith: monthPrefix } } }),
    ])
    const checked = new Set(todayRecs.filter(r => r.status !== 'absent').map(r => r.memberId)).size
    const mTotal = monthRecs.length
    const mPresent = monthRecs.filter(r => r.status === 'present').length
    const mLate = monthRecs.filter(r => r.status === 'late').length
    return {
      ...r, memberCount: ids.length,
      todayPresent: todayRecs.filter(r => r.status === 'present').length,
      todayLate: todayRecs.filter(r => r.status === 'late').length,
      todayAbsent: ids.length - checked,
      monthRate: mTotal ? Math.round((mPresent + mLate) / mTotal * 100) : 0
    }
  }))
  res.json(result)
})

// GET /api/super/records — all records across rooms
router.get('/records', [verifyToken, requireSuperAdmin], async (req, res) => {
  const { month, roomId } = req.query
  const where = {}
  if (roomId) {
    const members = await prisma.member.findMany({ where: { roomId }, select: { id: true } })
    where.memberId = { in: members.map(m => m.id) }
  }
  if (month) where.date = { startsWith: month }
  const records = await prisma.attendanceRecord.findMany({
    where, orderBy: [{ date: 'desc' }],
    include: { member: { select: { studentId: true, name: true, color: true, roomId: true, room: { select: { name: true, code: true } } } } }
  })
  res.json(records)
})

// --- PHASE 1 NEW ENDPOINTS ---

// GET /api/super/holidays — list all global holidays
router.get('/holidays', [verifyToken, requireSuperAdmin], async (req, res) => {
  const holidays = await prisma.holiday.findMany({
    where: { isGlobal: true },
    orderBy: { date: 'asc' }
  })
  res.json(holidays)
})

// POST /api/super/holidays — add global holiday
router.post('/holidays', [verifyToken, requireSuperAdmin], async (req, res) => {
  const { date, name } = req.body
  if (!date) return res.status(400).json({ error: 'Date is required' })

  // Find existing global holiday for date or create
  const existing = await prisma.holiday.findFirst({
    where: { date, isGlobal: true }
  })

  let holiday
  if (existing) {
    holiday = await prisma.holiday.update({
      where: { id: existing.id },
      data: { name: name || null }
    })
  } else {
    holiday = await prisma.holiday.create({
      data: { date, name: name || null, isGlobal: true }
    })
  }

  await logAuditAction({
    action: 'ADD_GLOBAL_HOLIDAY',
    actorRole: 'superadmin',
    actorName: 'Super Admin',
    details: { date, name },
    ipAddress: req.ip
  })

  res.status(201).json(holiday)
})

// DELETE /api/super/holidays/:id — delete global holiday
router.delete('/holidays/:id', [verifyToken, requireSuperAdmin], async (req, res) => {
  const holiday = await prisma.holiday.findUnique({ where: { id: req.params.id } })
  if (!holiday || !holiday.isGlobal) {
    return res.status(404).json({ error: 'Global holiday not found' })
  }

  await prisma.holiday.delete({ where: { id: req.params.id } })

  await logAuditAction({
    action: 'DELETE_GLOBAL_HOLIDAY',
    actorRole: 'superadmin',
    actorName: 'Super Admin',
    details: { date: holiday.date, name: holiday.name },
    ipAddress: req.ip
  })

  res.json({ ok: true })
})

// GET /api/super/audit-logs — list audit logs
router.get('/audit-logs', [verifyToken, requireSuperAdmin], async (req, res) => {
  const logs = await prisma.auditLog.findMany({
    take: 100,
    orderBy: { createdAt: 'desc' }
  })
  res.json(logs)
})

// GET /api/super/risk-members — early warning list of at-risk students/members
router.get('/risk-members', [verifyToken, requireSuperAdmin], async (req, res) => {
  const month = req.query.month || getLocalDateString().slice(0, 7)
  
  const members = await prisma.member.findMany({
    where: { isAdmin: false },
    include: {
      room: { select: { id: true, code: true, name: true } },
      attendance: {
        where: { date: { startsWith: month } },
        orderBy: { date: 'desc' }
      }
    }
  })

  const riskMembers = []

  for (const m of members) {
    const total = m.attendance.length
    if (total === 0) continue

    const absentRecords = m.attendance.filter(a => a.status === 'absent')
    const absentCount = absentRecords.length
    const presentCount = m.attendance.filter(a => a.status === 'present').length
    const lateCount = m.attendance.filter(a => a.status === 'late').length
    
    const attendanceRate = Math.round(((presentCount + lateCount) / total) * 100)

    // Calculate consecutive absent days
    // Group records by date
    const dateMap = {}
    m.attendance.forEach(a => {
      if (!dateMap[a.date]) dateMap[a.date] = []
      dateMap[a.date].push(a.status)
    })
    
    const sortedDates = Object.keys(dateMap).sort((a,b) => new Date(b) - new Date(a))
    let consecutiveAbsent = 0
    for (const d of sortedDates) {
      const statuses = dateMap[d]
      if (statuses.every(s => s === 'absent')) {
        consecutiveAbsent++
      } else {
        break
      }
    }

    // Flag criteria: absent >= 3 sessions OR attendanceRate < 80% OR consecutiveAbsent >= 2 days
    if (absentCount >= 3 || attendanceRate < 80 || consecutiveAbsent >= 2) {
      riskMembers.push({
        memberId: m.id,
        studentId: m.studentId,
        name: m.name,
        color: m.color,
        phone: m.phone,
        roomName: m.room.name,
        roomCode: m.room.code,
        totalSessions: total,
        absentCount,
        lateCount,
        presentCount,
        attendanceRate,
        consecutiveAbsentDays: consecutiveAbsent,
        riskLevel: (absentCount >= 6 || attendanceRate < 60 || consecutiveAbsent >= 4) ? 'HIGH' : 'MEDIUM'
      })
    }
  }

  // Sort by risk severity (HIGH first, then by absent count)
  riskMembers.sort((a,b) => {
    if (a.riskLevel === 'HIGH' && b.riskLevel !== 'HIGH') return -1
    if (a.riskLevel !== 'HIGH' && b.riskLevel === 'HIGH') return 1
    return b.absentCount - a.absentCount
  })

  res.json(riskMembers)
})

// GET /api/super/events — List all events across rooms
router.get('/events', [verifyToken, requireSuperAdmin], async (req, res) => {
  try {
    const events = await prisma.event.findMany({
      orderBy: { createdAt: 'desc' },
      include: {
        room: { select: { id: true, name: true, code: true } },
        participants: { select: { id: true } },
        attendances: { select: { id: true } }
      }
    })
    res.json(events)
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch events' })
  }
})

// GET /api/super/scanner-sessions — List all scanner sessions across rooms for Super Admin monitoring
router.get('/scanner-sessions', [verifyToken, requireSuperAdmin], async (req, res) => {
  try {
    const { roomId, status } = req.query
    const where = {}
    if (roomId) where.roomId = roomId
    if (status) where.status = status

    const now = new Date()
    const sessions = await prisma.scannerSession.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: {
        room: { select: { id: true, name: true, code: true, adminName: true } },
        member: { select: { id: true, name: true, studentId: true, color: true, avatar: true } },
        admin: { select: { id: true, name: true } }
      }
    })

    const result = sessions.map(s => {
      const logicalStatus = resolveScannerStatus(s, now)
      return {
        ...s,
        logicalStatus,
        primaryAdminName: s.admin?.name || s.room?.adminName || 'Admin'
      }
    })

    res.json(result)
  } catch (err) {
    res.status(500).json({ error: 'Failed to fetch super admin scanner sessions' })
  }
})

export default router
