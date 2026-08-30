import { Router } from 'express'
import jwt from 'jsonwebtoken'
import prisma from '../lib/prisma.js'
import { verifyToken } from '../middleware/auth.js'
import { requireAdmin } from '../middleware/auth.js'
import { getLocalDateString, getLocalMinutes } from '../utils/date.js'
import { getAttendanceBlock } from '../utils/attendanceDay.js'

const router = Router()

// POST /api/qr/generate - generate a QR token only on attendance days
router.post('/generate', verifyToken, requireAdmin, async (req, res) => {
  const { session, dynamic } = req.body
  if (!session) return res.status(400).json({ error: 'session required' })

  const now = new Date()
  const date = getLocalDateString(now)
  const tot = getLocalMinutes(now)

  const dayBlock = await getAttendanceBlock(prisma, req.user.roomId, date)
  if (dayBlock.blocked) {
    return res.status(403).json({
      error: dayBlock.reason,
      isWeekend: dayBlock.isWeekend,
      isHoliday: dayBlock.isHoliday,
    })
  }

  const mStart = parseInt(process.env.MORNING_START_MIN) || 480
  const mEnd   = parseInt(process.env.MORNING_END_MIN)   || 540
  const aStart = parseInt(process.env.AFTERNOON_START_MIN) || 780
  const aEnd   = parseInt(process.env.AFTERNOON_END_MIN)   || 840

  if (session === 'morning' && tot < mStart) {
    return res.status(403).json({ error: 'ຍັງບໍ່ຮອດເວລາເປີດສະແກນພາກເຊົ້າ (ເປີດ 08:00)' })
  }
  if (session === 'afternoon' && tot < aStart) {
    return res.status(403).json({ error: 'ຍັງບໍ່ຮອດເວລາເປີດສະແກນພາກສວາຍ (ເປີດ 13:00)' })
  }

  // If past attendance window, try to return existing token
  const isPastMorning = session === 'morning' && tot > mEnd
  const isPastAfternoon = session === 'afternoon' && tot > aEnd

  if (isPastMorning || isPastAfternoon) {
    const existing = await prisma.qRToken.findUnique({
      where: { roomId_session_date: { roomId: req.user.roomId, session, date } }
    })
    if (existing) {
      return res.json({ token: existing.token, session, date, expiresAt: existing.expiresAt, dbSaved: true, message: 'Past window, returning existing token' })
    }
  }

  // If dynamic=true, token expires in 30 seconds. Otherwise use default minutes.
  const expiresInMs = dynamic ? 30 * 1000 : (parseInt(process.env.QR_EXPIRES_MINUTES) || 90) * 60 * 1000
  const expiresAt = new Date(now.getTime() + expiresInMs)
  const expiresInStr = dynamic ? '30s' : `${parseInt(process.env.QR_EXPIRES_MINUTES) || 90}m`

  // Sign JWT token
  const token = jwt.sign(
    { roomId: req.user.roomId, session, date, type: 'qr' },
    process.env.QR_SECRET,
    { expiresIn: expiresInStr }
  )

  // Save to DB (upsert by roomId+session+date — proper composite unique key)
  let dbSaved = true
  try {
    await prisma.qRToken.upsert({
      where: { roomId_session_date: { roomId: req.user.roomId, session, date } },
      update: { token, expiresAt },
      create: { roomId: req.user.roomId, session, date, token, expiresAt }
    })
  } catch (err) {
    // Log the error so admin can investigate — token is still returned so scanning works
    console.error('[qr/generate] Failed to save QR token to DB:', err.message)
    dbSaved = false
  }

  res.json({ token, session, date, expiresAt, dbSaved })
})

// GET /api/qr/verify/:token — verify QR token when member scans
router.get('/verify/:token', verifyToken, async (req, res) => {
  try {
    const payload = jwt.verify(req.params.token, process.env.QR_SECRET)
    res.json({ valid: true, ...payload })
  } catch (e) {
    res.status(401).json({ valid: false, error: 'Invalid or expired QR' })
  }
})

export default router
