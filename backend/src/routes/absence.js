import { Router } from 'express'
import prisma from '../lib/prisma.js'
import { verifyToken } from '../middleware/auth.js'
import { requireAdmin } from '../middleware/auth.js'
import path from 'path'
import fs from 'fs'
import { notifyAdmin, notifyMember, notifySuperAdmin } from '../utils/notifications.js'

const router = Router()

// POST /api/absence — member submits absence report
router.post('/', verifyToken, async (req, res) => {
  if (!['member', 'admin'].includes(req.user.role)) return res.status(403).json({ error: 'Unauthorized' })
  if (!req.user.memberId) return res.status(403).json({ error: 'Account not linked to a member record' })
  const { date, session, reason, imageBase64 } = req.body
  if (!date || !session || !reason)
    return res.status(400).json({ error: 'ກະລຸນາໃສ່ຂໍ້ມູນໃຫ້ຄົບ' })

  // Check existing
  const exists = await prisma.absenceReport.findFirst({
    where: { memberId: req.user.memberId, date, session }
  })
  if (exists) return res.status(409).json({ error: 'ທ່ານໄດ້ສ່ງຄຳແຈ້ງໄວ້ແລ້ວ' })

  // Save image
  let imagePath = null
  if (imageBase64) {
    const dir = path.join(process.cwd(), 'uploads', 'absence')
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
    const ext = imageBase64.match(/^data:image\/(png|jpe?g|gif|webp)/i)?.[1] || 'jpg'
    const filename = `${req.user.memberId}_${date}_${session}_${Date.now()}.${ext}`
    const base64Data = imageBase64.replace(/^data:image\/\w+;base64,/, '')
    fs.writeFileSync(path.join(dir, filename), Buffer.from(base64Data, 'base64'))
    imagePath = `/uploads/absence/${filename}`
  }

  const report = await prisma.absenceReport.create({
    data: { memberId: req.user.memberId, date, session, reason, imagePath, status: 'pending' },
    include: { member: { select: { name: true, studentId: true, roomId: true } } }
  })
  await notifyAdmin(req.user.roomId, {
    type: 'absence_pending',
    title: 'New absence report',
    message: `${report.member?.name || 'A member'} submitted an absence report for ${date} (${session}).`,
    link: '/approvals'
  })
  await notifySuperAdmin(req.user.roomId, {
    type: 'absence_pending',
    title: 'New absence report',
    message: `${report.member?.name || 'A member'} submitted an absence report for ${date} (${session}).`,
    link: '?tab=records'
  })
  res.status(201).json(report)
})

// GET /api/absence/mine — member views own reports
router.get('/mine', verifyToken, async (req, res) => {
  if (!['member', 'admin'].includes(req.user.role)) return res.status(403).json({ error: 'Unauthorized' })
  if (!req.user.memberId) return res.status(403).json({ error: 'Account not linked to a member record' })
  const reports = await prisma.absenceReport.findMany({
    where: { memberId: req.user.memberId },
    orderBy: { createdAt: 'desc' }
  })
  res.json(reports)
})

// GET /api/absence — admin views all reports in room
router.get('/', verifyToken, requireAdmin, async (req, res) => {
  const { status } = req.query
  const memberIds = (await prisma.member.findMany({
    where: { roomId: req.user.roomId }, select: { id: true }
  })).map(m => m.id)
  const where = { memberId: { in: memberIds } }
  if (status) where.status = status
  const reports = await prisma.absenceReport.findMany({
    where,
    include: { member: { select: { studentId:true, name:true, color:true } } },
    orderBy: { createdAt: 'desc' }
  })
  res.json(reports)
})

// PATCH /api/absence/:id — admin approve/reject
router.patch('/:id', verifyToken, requireAdmin, async (req, res) => {
  const { status, adminNote } = req.body // approved | rejected
  if (!['approved', 'rejected', 'pending'].includes(status)) {
    return res.status(400).json({ error: 'Invalid status' })
  }

  const existing = await prisma.absenceReport.findFirst({
    where: { id: req.params.id, member: { roomId: req.user.roomId } },
    select: { id: true }
  })
  if (!existing) return res.status(404).json({ error: 'Absence report not found' })

  const report = await prisma.absenceReport.update({
    where: { id: existing.id },
    data: { status, adminNote: adminNote||null, updatedAt: new Date() },
    include: { member: true }
  })
  // If approved → change attendance status to excused
  if (status === 'approved') {
    await prisma.attendanceRecord.upsert({
      where: { memberId_date_session: { memberId: report.memberId, date: report.date, session: report.session } },
      update: { status: 'excused' },
      create: { memberId: report.memberId, date: report.date, session: report.session, status: 'excused', scanTime: null }
    })
  }
  await notifyMember(report.member, {
    type: `absence_${status}`,
    title: status === 'approved' ? 'Absence approved' : status === 'rejected' ? 'Absence rejected' : 'Absence updated',
    message: `Your absence report for ${report.date} (${report.session}) is ${status}.`,
    link: '/absence'
  })
  res.json(report)
})

export default router
