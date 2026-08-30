import { Router } from 'express'
import prisma from '../lib/prisma.js'
import { verifyToken, requireAdmin, requireActiveScannerSession } from '../middleware/auth.js'
import jwt from 'jsonwebtoken'
import {
  getLocalDateString,
  getLocalMinutes,
  getLocalTimeString,
} from '../utils/date.js'
import { getAttendanceBlock } from '../utils/attendanceDay.js'

const router = Router()

/**
 * คำนวณ attendance status จาก session และเวลาปัจจุบัน (นาทีนับจากเที่ยงคืน)
 * คืนค่า status string หรือ throw { statusCode, error } ถ้าอยู่นอกช่วงเวลา
 */
function getSessionStatus(session, tot) {
  const mStart = parseInt(process.env.MORNING_START_MIN) || 480
  const mLate  = parseInt(process.env.MORNING_LATE_MIN)  || 520
  const mEnd   = parseInt(process.env.MORNING_END_MIN)   || 540

  const aStart = parseInt(process.env.AFTERNOON_START_MIN) || 780
  const aLate  = parseInt(process.env.AFTERNOON_LATE_MIN)  || 820
  const aEnd   = parseInt(process.env.AFTERNOON_END_MIN)   || 840

  if (session === 'morning') {
    if (tot < mStart) {
      throw { statusCode: 403, error: 'ຍັງບໍ່ຮອດເວລາເປີດສະແກນພາກເຊົ້າ (ເປີດ 08:00)' }
    }
    if (tot <= mLate) return 'present'
    if (tot <= mEnd) return 'late'
    throw { statusCode: 403, error: 'ໝົດເວລາສະແກນພາກເຊົ້າແລ້ວ (ກາຍ 09:00)' }
  } else {
    if (tot < aStart) {
      throw { statusCode: 403, error: 'ຍັງບໍ່ຮອດເວລາເປີດສະແກນພາກສວາຍ (ເປີດ 13:00)' }
    }
    if (tot <= aLate) return 'present'
    if (tot <= aEnd) return 'late'
    throw { statusCode: 403, error: 'ໝົດເວລາສະແກນພາກສວາຍແລ້ວ (ກາຍ 14:00)' }
  }
}

// POST /api/attendance/scan — member scans QR
router.post('/scan', verifyToken, async (req, res) => {
  if (!['member', 'admin'].includes(req.user.role))
    return res.status(403).json({ error: 'Unauthorized' })
  
  if (!req.user.memberId)
    return res.status(403).json({ error: 'Account not linked to a member record' })

  const { qrToken } = req.body
  if (!qrToken) return res.status(400).json({ error: 'QR token required' })

  // Verify QR JWT
  let payload
  try {
    payload = jwt.verify(qrToken, process.env.QR_SECRET)
  } catch (e) {
    return res.status(401).json({ error: 'QR ໝົດອາຍຸ ຫຼື ບໍ່ຖືກຕ້ອງ' })
  }

  const { session, date, roomId } = payload

  // Check room matches
  if (roomId !== req.user.roomId)
    return res.status(403).json({ error: 'QR ບໍ່ແມ່ນຂອງຫ້ອງນີ້' })

  const dayBlock = await getAttendanceBlock(prisma, req.user.roomId, date)
  if (dayBlock.blocked) {
    return res.status(403).json({ error: dayBlock.reason })
  }

  // Check time window
  const now = new Date()
  const tot = getLocalMinutes(now)
  let status
  try {
    status = getSessionStatus(session, tot)
  } catch (e) {
    return res.status(e.statusCode).json({ error: e.error })
  }

  // Check duplicate
  const existing = await prisma.attendanceRecord.findUnique({
    where: { memberId_date_session: { memberId: req.user.memberId, date, session } }
  })
  if (existing) return res.status(409).json({ error: 'ທ່ານເຊັກຊື່ໄປແລ້ວ' })

  // Format scan time
  const scanTime = getLocalTimeString(now)

  const record = await prisma.attendanceRecord.create({
    data: { 
      memberId: req.user.memberId, 
      date, 
      session, 
      status, 
      scanTime,
      markedBy: 'QR Scan'
    }
  })

  res.json({ ...record, scanTime, status })
})

// POST /api/attendance/scanner-scan — Temporary Scanner Member scans a room member's QR or submits studentId
router.post('/scanner-scan', verifyToken, requireActiveScannerSession, async (req, res) => {
  try {
    const scannerSession = req.scannerSession
    const now = new Date()

    // ── 1. Extract input (qrData preferred, fallback to qrToken or studentId) ──
    const rawInput = req.body.qrData || req.body.qrToken || req.body.studentId
    if (!rawInput || (typeof rawInput === 'string' && !rawInput.trim())) {
      return res.status(400).json({ error: 'Valid QR data or studentId required', code: 'INVALID_QR' })
    }

    let scannedStudentId = null
    let qrRoomId = null
    let targetSession = null
    let targetDate = null

    const inputStr = typeof rawInput === 'string' ? rawInput.trim() : String(rawInput)

    // ── 2. QR Payload Parsing ──────────────────────────────────────────────────
    // Option A: Try JSON string
    if (inputStr.startsWith('{') && inputStr.endsWith('}')) {
      try {
        const parsed = JSON.parse(inputStr)
        if (parsed.studentId) scannedStudentId = String(parsed.studentId).trim()
        if (parsed.roomId) qrRoomId = String(parsed.roomId).trim()
        if (parsed.session) targetSession = String(parsed.session).trim()
        if (parsed.date) targetDate = String(parsed.date).trim()
      } catch (err) {
        // Not valid JSON
      }
    }

    // Option B: Try JWT token verification
    if (!scannedStudentId && inputStr.includes('.')) {
      try {
        const payload = jwt.verify(inputStr, process.env.QR_SECRET)
        if (payload.studentId) scannedStudentId = String(payload.studentId).trim()
        if (payload.roomId) qrRoomId = String(payload.roomId).trim()
        if (payload.session) targetSession = String(payload.session).trim()
        if (payload.date) targetDate = String(payload.date).trim()
      } catch (err) {
        // JWT invalid or expired
      }
    }

    // Option C: Plain Student ID (alphanumeric string without spaces/JSON/JWT structure)
    if (!scannedStudentId) {
      if (inputStr.length > 0 && inputStr.length <= 50 && !inputStr.includes(' ')) {
        scannedStudentId = inputStr
      }
    }

    // Fallback: If studentId was explicitly passed in body separate from qrData
    if (!scannedStudentId && req.body.studentId) {
      scannedStudentId = String(req.body.studentId).trim()
    }

    if (!scannedStudentId) {
      return res.status(400).json({ error: 'Invalid QR token or payload format', code: 'INVALID_QR' })
    }

    // ── 3. Same-room check on QR payload (if QR embedded a roomId) ────────────
    if (qrRoomId && qrRoomId !== scannerSession.roomId) {
      return res.status(403).json({ error: 'QR belongs to a different room', code: 'CROSS_ROOM_REJECTED' })
    }

    // ── 4. Target Member Lookup ───────────────────────────────────────────────
    // First, lookup target member in the scanner operator's room
    let scannedMember = await prisma.member.findFirst({
      where: {
        studentId: scannedStudentId.toUpperCase(),
        roomId: scannerSession.roomId
      }
    })

    // If not found in operator's room, check if studentId belongs to another room
    if (!scannedMember) {
      const otherRoomMember = await prisma.member.findFirst({
        where: {
          studentId: scannedStudentId.toUpperCase()
        }
      })
      if (otherRoomMember) {
        return res.status(403).json({
          error: 'Scanned member belongs to a different room',
          code: 'CROSS_ROOM_REJECTED'
        })
      }
    }

    if (!scannedMember || scannedMember.status !== 'approved') {
      return res.status(404).json({
        error: 'Member not found or not approved',
        code: 'MEMBER_NOT_FOUND'
      })
    }

    // ── 5. Same-room check on target Member ──────────────────────────────────
    if (scannedMember.roomId !== scannerSession.roomId) {
      return res.status(403).json({
        error: 'Scanned member belongs to a different room',
        code: 'CROSS_ROOM_REJECTED'
      })
    }

    // ── 6. Self Scan Prevention ───────────────────────────────────────────────
    if (scannedMember.id === req.user.memberId) {
      return res.status(400).json({
        error: 'You cannot scan your own QR code as scanner operator',
        code: 'SELF_SCAN_REJECTED'
      })
    }

    // ── 7. Date and Session Determination ─────────────────────────────────────
    const date = targetDate || getLocalDateString(now)
    const tot = getLocalMinutes(now)
    const aStart = parseInt(process.env.AFTERNOON_START_MIN) || 780
    const session = targetSession || (tot < aStart ? 'morning' : 'afternoon')

    // ── 8. Holiday / Weekend Block Check ──────────────────────────────────────
    const dayBlock = await getAttendanceBlock(prisma, scannerSession.roomId, date)
    if (dayBlock.blocked) {
      return res.status(403).json({ error: dayBlock.reason })
    }

    // ── 9. Attendance Session Time Window Enforcement ─────────────────────────
    let attendanceStatus
    try {
      attendanceStatus = getSessionStatus(session, tot)
    } catch (e) {
      return res.status(e.statusCode || 403).json({ error: e.error || 'Outside allowed attendance window' })
    }

    // ── 10. Duplicate Attendance Prevention ───────────────────────────────────
    const existing = await prisma.attendanceRecord.findUnique({
      where: { memberId_date_session: { memberId: scannedMember.id, date, session } }
    })
    if (existing) {
      return res.status(409).json({
        error: `${scannedMember.name} ໄດ້ເຊັກຊື່ໄປແລ້ວ`,
        code: 'DUPLICATE_ATTENDANCE'
      })
    }

    // ── 11. Create Attendance Record with Operator Audit ──────────────────────
    const scanTime = getLocalTimeString(now)
    
    // Retrieve scanner member name from DB if not attached to req.user token
    let operatorName = req.user.name
    let operatorStudentId = req.user.studentId

    if (!operatorName) {
      const dbOp = await prisma.member.findUnique({
        where: { id: req.user.memberId },
        select: { name: true, studentId: true }
      })
      operatorName = dbOp?.name || dbOp?.studentId || 'Scanner'
      operatorStudentId = dbOp?.studentId || req.user.studentId
    }

    const record = await prisma.attendanceRecord.create({
      data: {
        memberId: scannedMember.id,
        date,
        session,
        status: attendanceStatus,
        scanTime,
        markedBy: `Scanner: ${operatorName}`,
        scannerSessionId: scannerSession.id
      },
      include: {
        member: { select: { id: true, name: true, studentId: true, color: true, avatar: true } },
        scannerSession: {
          select: {
            id: true,
            memberId: true,
            member: { select: { id: true, name: true, studentId: true } }
          }
        }
      }
    })

    // Calculate current total scanned count for this active scanner session
    const scannedTodayCount = await prisma.attendanceRecord.count({
      where: { scannerSessionId: scannerSession.id }
    })

    return res.json({
      ...record,
      scannedTodayCount,
      scannerOperator: {
        memberId: req.user.memberId,
        name: operatorName,
        studentId: operatorStudentId
      }
    })
  } catch (e) {
    console.error(`POST /api/attendance/scanner-scan error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'Scanner scan failed' })
  }
})


router.get('/', verifyToken, async (req, res) => {
  const { month, memberId } = req.query
  const where = {}

  if (req.user.role === 'member') {
    where.memberId = req.user.memberId
  } else {
    const members = await prisma.member.findMany({
      where: { roomId: req.user.roomId, status: 'approved' },
      select: { id: true }
    })
    const memberIds = members.map(m => m.id)
    where.memberId = { in: memberIds }
    if (memberId) {
      if (!memberIds.includes(memberId)) return res.json([])
      where.memberId = memberId
    }
  }
  if (month) where.date = { startsWith: month }

  const records = await prisma.attendanceRecord.findMany({
    where,
    orderBy: [{ date: 'desc' }, { session: 'asc' }],
    include: {
      member: { select: { studentId: true, name: true, color: true, avatar: true } },
      scannerSession: {
        select: {
          id: true,
          memberId: true,
          member: { select: { id: true, name: true, studentId: true } }
        }
      }
    }
  })
  res.json(records)
})

// GET /api/attendance/today — today's records for room
router.get('/today', verifyToken, requireAdmin, async (req, res) => {
  const today = getLocalDateString()
  const members = await prisma.member.findMany({
    where: { roomId: req.user.roomId, status: 'approved' },
    select: { id: true }
  })
  const records = await prisma.attendanceRecord.findMany({
    where: { memberId: { in: members.map(m => m.id) }, date: today },
    include: {
      member: { select: { studentId: true, name: true, color: true, avatar: true } },
      scannerSession: {
        select: {
          id: true,
          memberId: true,
          member: { select: { id: true, name: true, studentId: true } }
        }
      }
    },
    orderBy: { scanTime: 'desc' }
  })
  res.json(records)
})

// GET /api/attendance/dashboard
router.get('/dashboard', verifyToken, requireAdmin, async (req, res) => {
  const today = getLocalDateString()
  const month = today.slice(0, 7)

  const members = await prisma.member.findMany({
    where: { roomId: req.user.roomId, status: 'approved' },
    select: { id: true }
  })
  const ids = members.map(m => m.id)
  const totalMembers = ids.length

  const [todayRecs, monthRecs] = await Promise.all([
    prisma.attendanceRecord.findMany({ where: { memberId: { in: ids }, date: today } }),
    prisma.attendanceRecord.findMany({ where: { memberId: { in: ids }, date: { startsWith: month } } })
  ])

  // นับ unique members per status (นับคน ไม่ใช่ sessions)
  const presentSet = new Set(todayRecs.filter(r => r.status === 'present').map(r => r.memberId))
  const lateSet    = new Set(todayRecs.filter(r => r.status === 'late').map(r => r.memberId))
  const checkedSet = new Set(todayRecs.filter(r => r.status !== 'absent').map(r => r.memberId))

  res.json({
    totalMembers,
    todayChecked:  checkedSet.size,
    todayPresent:  presentSet.size,              // unique คนที่ present
    todayLate:     lateSet.size,                 // unique คนที่ late
    todayAbsent:   totalMembers - checkedSet.size, // คนที่ไม่ได้เช็คชื่อเลย
    monthPresent:  monthRecs.filter(r => r.status === 'present').length,
    monthLate:     monthRecs.filter(r => r.status === 'late').length,
    monthAbsent:   monthRecs.filter(r => r.status === 'absent').length,
  })
})

// POST /api/attendance/head-sign-in — Mark Head of Room as present
router.post('/head-sign-in', verifyToken, requireAdmin, async (req, res) => {
  const { session } = req.body
  if (!session) return res.status(400).json({ error: 'Missing session' })

  const today = getLocalDateString()
  const now = new Date()
  const scanTime = getLocalTimeString(now)
  const tot = getLocalMinutes(now)

  const dayBlock = await getAttendanceBlock(prisma, req.user.roomId, today)
  if (dayBlock.blocked) {
    return res.status(403).json({ error: dayBlock.reason })
  }

  let status
  try {
    status = getSessionStatus(session, tot)
  } catch (e) {
    return res.status(e.statusCode).json({ error: e.error })
  }

  try {
    const member = await prisma.member.findFirst({
      where: { 
        roomId: req.user.roomId, 
        isAdmin: true,
        status: 'approved'
      }
    })

    if (!member) return res.status(404).json({ error: 'ບໍ່ພົບລາຍຊື່ຫົວໜ້າຫ້ອງ (Admin) ໃນລະບົບ' })

    const existing = await prisma.attendanceRecord.findUnique({
      where: { memberId_date_session: { memberId: member.id, date: today, session } }
    })
    if (existing) return res.status(409).json({ error: 'ທ່ານເຊັກຊື່ໄປແລ້ວສຳລັບຊ່ວງນີ້' })

    const record = await prisma.attendanceRecord.create({
      data: { memberId: member.id, date: today, session, status, scanTime, markedBy: 'Admin Console' }
    })

    res.json({ success: true, name: member.name })
  } catch (e) {
    console.error('head-check-in error:', e)
    res.status(500).json({ error: 'Failed to check in' })
  }
})


// PATCH /api/attendance/mark-absent — auto mark absent end of session
router.patch('/mark-absent', verifyToken, requireAdmin, async (req, res) => {
  const { session } = req.body
  if (!session) return res.status(400).json({ error: 'Session required' })

  const today = getLocalDateString()
  const dayBlock = await getAttendanceBlock(prisma, req.user.roomId, today)
  if (dayBlock.blocked) {
    return res.status(403).json({ error: dayBlock.reason })
  }

  const members = await prisma.member.findMany({
    where: { roomId: req.user.roomId, status: 'approved' },
    select: { id: true }
  })

  // Fetch all existing records for today and the specific session
  const memberIds = members.map(m => m.id)
  const existingRecords = await prisma.attendanceRecord.findMany({
    where: { memberId: { in: memberIds }, date: today, session },
    select: { memberId: true }
  })

  // Build a Set for O(1) lookup
  const existingSet = new Set(existingRecords.map(r => r.memberId))

  // Build batch of missing records
  const toCreate = []
  for (const m of members) {
    if (!existingSet.has(m.id)) {
      toCreate.push({ memberId: m.id, date: today, session, status: 'absent', scanTime: null, markedBy: 'Admin (Auto)' })
    }
  }

  // Batch insert
  const result = await prisma.attendanceRecord.createMany({
    data: toCreate
  })

  res.json({ marked: result.count })
})

export default router
