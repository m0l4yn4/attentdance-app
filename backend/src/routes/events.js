import { Router } from 'express'
import jwt from 'jsonwebtoken'
import prisma from '../lib/prisma.js'
import { verifyToken, requireAdmin } from '../middleware/auth.js'
import { getLocalDateString, getLocalMinutes, getLocalTimeString } from '../utils/date.js'
import { notifyMember } from '../utils/notifications.js'

const router = Router()

// Helper: parse HH:MM to total minutes
function parseTimeToMinutes(timeStr) {
  if (!timeStr) return 0
  const [h, m] = timeStr.split(':').map(Number)
  return (h || 0) * 60 + (m || 0)
}

// GET /api/events — Get all events for the current room
router.get('/', verifyToken, async (req, res) => {
  try {
    const roomId = req.user.roomId
    const events = await prisma.event.findMany({
      where: { roomId },
      orderBy: { createdAt: 'desc' },
      include: {
        participants: {
          include: { member: { select: { id: true, name: true, studentId: true, avatar: true } } }
        },
        attendances: {
          include: { member: { select: { id: true, name: true, studentId: true, avatar: true } } }
        }
      }
    })

    // If request comes from a member, filter only events where they are invited (or events open to all)
    if (req.user.role === 'member' && req.user.memberId) {
      const filtered = events.filter(ev => {
        if (!ev.participants || ev.participants.length === 0) return true
        return ev.participants.some(p => p.memberId === req.user.memberId)
      })
      return res.json(filtered)
    }

    res.json(events)
  } catch (err) {
    console.error('[events/list] Error:', err)
    res.status(500).json({ error: 'Failed to fetch events' })
  }
})

// GET /api/events/active — Check if there is an active event right now for this room
router.get('/active', verifyToken, async (req, res) => {
  try {
    const roomId = req.user.roomId
    const now = new Date()
    const today = getLocalDateString(now)
    const currentMin = getLocalMinutes(now)

    // Find active events for today
    const events = await prisma.event.findMany({
      where: {
        roomId,
        status: 'active',
        dates: { has: today }
      },
      include: {
        participants: {
          include: { member: { select: { id: true, name: true, studentId: true } } }
        }
      }
    })

    // Filter event whose time window (startTime - 5min to endTime) is active right now
    const activeEvent = events.find(ev => {
      const startMin = parseTimeToMinutes(ev.startTime) - 5 // allow 5 mins early
      const endMin = parseTimeToMinutes(ev.endTime)
      return currentMin >= startMin && currentMin <= endMin
    })

    if (!activeEvent) {
      return res.json({ active: false })
    }

    // Sign a temporary event QR token if active
    const token = jwt.sign(
      { roomId, eventId: activeEvent.id, date: today, type: 'event_qr' },
      process.env.QR_SECRET,
      { expiresIn: '12h' }
    )

    res.json({
      active: true,
      event: activeEvent,
      token,
      date: today
    })
  } catch (err) {
    console.error('[events/active] Error:', err)
    res.status(500).json({ error: 'Failed to check active event' })
  }
})

// POST /api/events — Create a new event (Admin only)
router.post('/', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { title, description, organizer, location, coverImage, dates, startTime, endTime, lateMinutes, participantIds } = req.body
    if (!title || !startTime || !endTime) {
      return res.status(400).json({ error: 'ชื่อกิจกรรม เวลาเริ่มต้น และเวลาสิ้นสุดเป็นข้อมูลจำเป็น' })
    }

    const roomId = req.user.roomId
    const eventDates = Array.isArray(dates) && dates.length > 0 ? dates : [getLocalDateString()]

    const event = await prisma.event.create({
      data: {
        roomId,
        title: title.trim(),
        description: description?.trim() || null,
        organizer: organizer?.trim() || null,
        location: location?.trim() || null,
        coverImage: coverImage || null,
        dates: eventDates,
        startTime,
        endTime,
        lateMinutes: parseInt(lateMinutes) || 15,
        status: 'active',
        participants: Array.isArray(participantIds) && participantIds.length > 0 ? {
          create: participantIds.map(memberId => ({ memberId }))
        } : undefined
      },
      include: {
        participants: {
          include: { member: { select: { id: true, roomId: true, name: true, studentId: true, avatar: true } } }
        }
      }
    })

    // Send real-time notifications + Web Push to all invited members
    sendEventNotifications(event, roomId).catch(e => console.error(e))

    res.status(214).json(event)
  } catch (err) {
    console.error('[events/create] Error:', err)
    res.status(500).json({ error: err.message || 'ไม่สามารถสร้างกิจกรรมได้' })
  }
})

// Helper: send event notifications strictly to room members or selected group only
async function sendEventNotifications(event, roomId) {
  try {
    let targetMembers = []
    if (event.participants && event.participants.length > 0) {
      // Only members in the selected group belonging to this room
      targetMembers = event.participants.map(p => p.member).filter(m => m && m.roomId === roomId)
    } else {
      // Only approved members belonging to this admin's room
      targetMembers = await prisma.member.findMany({
        where: { roomId, status: 'approved' },
        select: { id: true, roomId: true, name: true }
      })
    }

    if (!targetMembers || targetMembers.length === 0) return

    const title = `📢 กิจกรรมใหม่: ${event.title}`
    const message = `🕒 เวลา: ${event.startTime} - ${event.endTime} น. | 📍 สถานที่: ${event.location || 'ในห้อง'} | 👤 ผู้จัด: ${event.organizer || '-'}`

    await Promise.all(
      targetMembers.map(m =>
        notifyMember(m, {
          type: 'event',
          title,
          message,
          link: '/scan'
        })
      )
    )
  } catch (err) {
    console.error('[sendEventNotifications] Error:', err)
  }
}

// POST /api/events/:id/notify — Broadcast real-time notification to members (Admin only)
router.post('/:id/notify', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params
    const roomId = req.user.roomId

    const event = await prisma.event.findFirst({
      where: { id, roomId },
      include: {
        participants: {
          include: { member: { select: { id: true, roomId: true, name: true } } }
        }
      }
    })
    if (!event) return res.status(404).json({ error: 'ไม่พบกิจกรรมนี้' })

    await sendEventNotifications(event, roomId)

    res.json({ success: true, message: 'ส่งการแจ้งเตือนไปยังสมาชิกเรียบร้อยแล้ว' })
  } catch (err) {
    console.error('[events/notify] Error:', err)
    res.status(500).json({ error: 'ไม่สามารถส่งการแจ้งเตือนได้' })
  }
})

// PATCH /api/events/:id — Update event (Admin only)
router.patch('/:id', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params
    const { title, description, organizer, location, coverImage, dates, startTime, endTime, lateMinutes, status, participantIds } = req.body

    const existing = await prisma.event.findFirst({
      where: { id, roomId: req.user.roomId }
    })
    if (!existing) return res.status(404).json({ error: 'ไม่พบกิจกรรมนี้' })

    // Update main fields
    const updated = await prisma.event.update({
      where: { id },
      data: {
        title: title !== undefined ? title.trim() : undefined,
        description: description !== undefined ? description?.trim() : undefined,
        organizer: organizer !== undefined ? organizer?.trim() : undefined,
        location: location !== undefined ? location?.trim() : undefined,
        coverImage: coverImage !== undefined ? coverImage : undefined,
        dates: Array.isArray(dates) ? dates : undefined,
        startTime: startTime !== undefined ? startTime : undefined,
        endTime: endTime !== undefined ? endTime : undefined,
        lateMinutes: lateMinutes !== undefined ? parseInt(lateMinutes) : undefined,
        status: status !== undefined ? status : undefined
      }
    })

    // Update participants if provided
    if (Array.isArray(participantIds)) {
      await prisma.eventParticipant.deleteMany({ where: { eventId: id } })
      if (participantIds.length > 0) {
        await prisma.eventParticipant.createMany({
          data: participantIds.map(memberId => ({ eventId: id, memberId }))
        })
      }
    }

    const fullEvent = await prisma.event.findUnique({
      where: { id },
      include: {
        participants: { include: { member: { select: { id: true, name: true, studentId: true, avatar: true } } } },
        attendances: { include: { member: { select: { id: true, name: true, studentId: true, avatar: true } } } }
      }
    })

    res.json(fullEvent)
  } catch (err) {
    console.error('[events/update] Error:', err)
    res.status(500).json({ error: 'ไม่สามารถอัปเดตกิจกรรมได้' })
  }
})

// DELETE /api/events/:id — Delete event (Admin only)
router.delete('/:id', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params
    const existing = await prisma.event.findFirst({
      where: { id, roomId: req.user.roomId }
    })
    if (!existing) return res.status(404).json({ error: 'ไม่พบกิจกรรมนี้' })

    await prisma.event.delete({ where: { id } })
    res.json({ success: true, message: 'ลบกิจกรรมเรียบร้อยแล้ว' })
  } catch (err) {
    console.error('[events/delete] Error:', err)
    res.status(500).json({ error: 'ไม่สามารถลบกิจกรรมได้' })
  }
})

// POST /api/events/scan — Member/Admin scans Event QR
router.post('/scan', verifyToken, async (req, res) => {
  try {
    const { qrToken, eventId: targetEventId } = req.body
    let eventId = targetEventId
    let date = getLocalDateString()

    if (qrToken) {
      try {
        const payload = jwt.verify(qrToken, process.env.QR_SECRET)
        if (payload.type === 'event_qr') {
          eventId = payload.eventId
          if (payload.date) date = payload.date
        }
      } catch (e) {
        return res.status(401).json({ error: 'QR Token กิจกรรมหมดอายุหรือไม่ถูกต้อง' })
      }
    }

    if (!eventId) {
      return res.status(400).json({ error: 'ไม่ระบุ Event ID' })
    }

    const event = await prisma.event.findUnique({
      where: { id: eventId },
      include: {
        participants: true
      }
    })

    if (!event || event.roomId !== req.user.roomId) {
      return res.status(404).json({ error: 'ไม่พบกิจกรรมนี้ในห้องของคุณ' })
    }

    const memberId = req.user.memberId
    if (!memberId) {
      return res.status(403).json({ error: 'ไม่พบบัญชีสมาชิก' })
    }

    // Check if event has restricted participants list
    if (event.participants.length > 0) {
      const isInvited = event.participants.some(p => p.memberId === memberId)
      if (!isInvited) {
        return res.status(403).json({ error: 'คุณไม่ได้อยู่ในรายชื่อผู้เข้าร่วมกิจกรรมนี้' })
      }
    }

    // Determine status (present / late)
    const now = new Date()
    const currentMin = getLocalMinutes(now)
    const startMin = parseTimeToMinutes(event.startTime)
    const lateMin = startMin + (event.lateMinutes || 15)
    const scanTime = getLocalTimeString(now)

    const status = currentMin <= lateMin ? 'present' : 'late'

    // Upsert EventAttendance
    const attendance = await prisma.eventAttendance.upsert({
      where: { eventId_memberId_date: { eventId, memberId, date } },
      update: { scanTime, status },
      create: { eventId, memberId, date, scanTime, status }
    })

    res.json({
      success: true,
      attendance,
      event: {
        id: event.id,
        title: event.title,
        organizer: event.organizer,
        location: event.location,
        startTime: event.startTime,
        endTime: event.endTime,
        coverImage: event.coverImage
      },
      scanTime,
      status
    })
  } catch (err) {
    console.error('[events/scan] Error:', err)
    res.status(500).json({ error: err.message || 'ไม่สามารถสแกนเข้าร่วมกิจกรรมได้' })
  }
})

// GET /api/events/:id/attendance — Get attendance list for an event
router.get('/:id/attendance', verifyToken, async (req, res) => {
  try {
    const { id } = req.params
    const { date } = req.query
    const targetDate = date || getLocalDateString()

    const event = await prisma.event.findFirst({
      where: { id, roomId: req.user.roomId },
      include: {
        participants: {
          include: { member: { select: { id: true, name: true, studentId: true, avatar: true } } }
        },
        attendances: {
          where: { date: targetDate },
          include: { member: { select: { id: true, name: true, studentId: true, avatar: true } } }
        }
      }
    })
    if (!event) return res.status(404).json({ error: 'ไม่พบกิจกรรมนี้' })

    res.json(event)
  } catch (err) {
    console.error('[events/attendance] Error:', err)
    res.status(500).json({ error: 'Failed to fetch attendance list' })
  }
})

// POST /api/events/:id/attendance/manual — Admin batch tick members for an event
router.post('/:id/attendance/manual', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id } = req.params
    const { memberIds, date } = req.body
    const targetDate = date || getLocalDateString()

    const event = await prisma.event.findFirst({
      where: { id, roomId: req.user.roomId }
    })
    if (!event) return res.status(404).json({ error: 'ไม่พบกิจกรรมนี้' })

    if (!Array.isArray(memberIds)) {
      return res.status(400).json({ error: 'memberIds ต้องเป็น Array' })
    }

    const scanTime = getLocalTimeString()

    // Perform upsert for each selected member
    const results = await Promise.all(
      memberIds.map(memberId =>
        prisma.eventAttendance.upsert({
          where: { eventId_memberId_date: { eventId: id, memberId, date: targetDate } },
          update: { status: 'present', scanTime },
          create: { eventId: id, memberId, date: targetDate, scanTime, status: 'present' }
        })
      )
    )

    res.json({ success: true, count: results.length, date: targetDate })
  } catch (err) {
    console.error('[events/attendance/manual] Error:', err)
    res.status(500).json({ error: 'ไม่สามารถบันทึกข้อมูลได้' })
  }
})

// DELETE /api/events/:id/attendance/:memberId — Remove attendance entry
router.delete('/:id/attendance/:memberId', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { id, memberId } = req.params
    const { date } = req.query
    const targetDate = date || getLocalDateString()

    await prisma.eventAttendance.deleteMany({
      where: { eventId: id, memberId, date: targetDate }
    })

    res.json({ success: true, message: 'ลบการเข้าร่วมเรียบร้อยแล้ว' })
  } catch (err) {
    console.error('[events/attendance/delete] Error:', err)
    res.status(500).json({ error: 'ไม่สามารถลบข้อมูลได้' })
  }
})

export default router
