import { Router } from 'express'
import prisma from '../lib/prisma.js'
import { verifyToken } from '../middleware/auth.js'
import { requireAdmin } from '../middleware/auth.js'
import { getLocalDateString, getLocalMinutes } from '../utils/date.js'
import { getAttendanceBlock } from '../utils/attendanceDay.js'

const router = Router()

// GET /api/holidays - list holidays for room
router.get('/', verifyToken, async (req, res) => {
  const roomId = req.user.roomId
  const holidays = await prisma.holiday.findMany({
    where: { roomId },
    orderBy: { date: 'asc' },
  })
  res.json(holidays)
})

// POST /api/holidays - add holiday (admin)
router.post('/', verifyToken, requireAdmin, async (req, res) => {
  const { date, name } = req.body
  if (!date) return res.status(400).json({ error: 'Date is required' })

  const holiday = await prisma.holiday.upsert({
    where: { roomId_date: { roomId: req.user.roomId, date } },
    update: { name: name || null },
    create: { roomId: req.user.roomId, date, name: name || null },
  })
  res.status(201).json(holiday)
})

// DELETE /api/holidays/:id - remove holiday (admin)
router.delete('/:id', verifyToken, requireAdmin, async (req, res) => {
  const result = await prisma.holiday.deleteMany({
    where: { id: req.params.id, roomId: req.user.roomId },
  })
  if (!result.count) return res.status(404).json({ error: 'Holiday not found' })
  res.json({ ok: true })
})

// GET /api/holidays/check/:date - check if date blocks attendance
router.get('/check/:date', verifyToken, async (req, res) => {
  const { date } = req.params
  const block = await getAttendanceBlock(prisma, req.user.roomId, date)
  res.json({
    isHoliday: block.blocked,
    isWeekend: block.isWeekend,
    holiday: block.holiday,
    reason: block.reason || null,
  })
})

// GET /api/holidays/qr-status/:session - verify if QR can be scanned right now
router.get('/qr-status/:session', verifyToken, async (req, res) => {
  try {
    const { session } = req.params
    const now = new Date()
    const today = getLocalDateString(now)
    const tot = getLocalMinutes(now)

    const block = await getAttendanceBlock(prisma, req.user.roomId, today)
    if (block.blocked) {
      return res.json({
        open: false,
        onTime: false,
        closeAt: null,
        isWeekend: block.isWeekend,
        isHoliday: block.isHoliday,
        holiday: block.holiday,
        reason: block.reason,
      })
    }

    const mStart = parseInt(process.env.MORNING_START_MIN) || 480
    const mLate  = parseInt(process.env.MORNING_LATE_MIN)  || 520
    const mEnd   = parseInt(process.env.MORNING_END_MIN)   || 540

    const aStart = parseInt(process.env.AFTERNOON_START_MIN) || 780
    const aLate  = parseInt(process.env.AFTERNOON_LATE_MIN)  || 820
    const aEnd   = parseInt(process.env.AFTERNOON_END_MIN)   || 840

    if (session === 'morning') {
      if (tot < mStart) {
        return res.json({ open: false, reason: 'ຍັງບໍ່ຮອດເວລາເປີດສະແກນພາກເຊົ້າ (ເປີດ 08:00)' })
      }
      if (tot > mEnd) {
        return res.json({ open: false, reason: 'ປິດເວລາສະແກນພາກເຊົ້າແລ້ວ (ກາຍ 09:00)' })
      }
      return res.json({ open: true, onTime: tot <= mLate, closeAt: '09:00', isWeekend: false, isHoliday: false, reason: '' })
    }

    if (tot < aStart) {
      return res.json({ open: false, reason: 'ຍັງບໍ່ຮອດເວລາເປີດສະແກນພາກສວາຍ (ເປີດ 13:00)' })
    }
    if (tot > aEnd) {
      return res.json({ open: false, reason: 'ປິດເວລາສະແກນພາກສວາຍແລ້ວ (ກາຍ 14:00)' })
    }
    return res.json({ open: true, onTime: tot <= aLate, closeAt: '14:00', isWeekend: false, isHoliday: false, reason: '' })
  } catch (e) {
    console.error('QR status error:', e)
    res.json({ open: false, reason: 'Failed to check attendance status' })
  }
})

export default router
