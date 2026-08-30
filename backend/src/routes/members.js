import { Router } from 'express'
import prisma from '../lib/prisma.js'
import { verifyToken } from '../middleware/auth.js'
import { requireAdmin } from '../middleware/auth.js'
import bcrypt from 'bcryptjs'
import path from 'path'
import fs from 'fs'
import { notifyMember } from '../utils/notifications.js'

const router = Router()

// Curated palette — all colors readable on both light and dark backgrounds
const PROFILE_COLORS = [
  '#3b82f6', '#2563eb', '#06b6d4', '#0891b2', '#38bdf8',
  '#10b981', '#059669', '#14b8a6', '#0d9488', '#4ade80',
  '#8b5cf6', '#7c3aed', '#a855f7', '#6366f1', '#c084fc',
  '#f43f5e', '#e11d48', '#ec4899', '#db2777', '#f472b6',
  '#f59e0b', '#d97706', '#fb923c', '#ea580c', '#fbbf24',
  '#84cc16', '#65a30d', '#22c55e', '#16a34a',
  '#64748b', '#7f6b9e', '#c2765a', '#5b8fa8',
]
const randomColor = () => PROFILE_COLORS[Math.floor(Math.random() * PROFILE_COLORS.length)]

async function updateMemberInRoom(id, roomId, data, select) {
  const result = await prisma.member.updateMany({ where: { id, roomId }, data })
  if (!result.count) return null
  return prisma.member.findUnique({ where: { id }, select })
}

// GET /api/members
router.get('/', verifyToken, requireAdmin, async (req, res) => {
  const members = await prisma.member.findMany({
    where: { roomId: req.user.roomId, status: 'approved' },
    orderBy: { createdAt: 'asc' },
    select: { id:true, studentId:true, name:true, color:true, phone:true, note:true, avatar:true, status:true, isAdmin:true, createdAt:true }
  })
  res.json(members)
})

// GET /api/members/pending
router.get('/pending', verifyToken, requireAdmin, async (req, res) => {
  const members = await prisma.member.findMany({
    where: { roomId: req.user.roomId, status: 'pending' },
    orderBy: { createdAt: 'asc' },
    select: { id:true, studentId:true, name:true, color:true, phone:true, avatar:true, status:true, createdAt:true }
  })
  res.json(members)
})

// GET /api/members/stats
router.get('/stats', verifyToken, requireAdmin, async (req, res) => {
  try {
    const members = await prisma.member.findMany({
      where: { roomId: req.user.roomId, status: 'approved' },
      select: {
        id: true, studentId: true, name: true, color: true,
        phone: true, avatar: true, status: true,
        attendance: {
          select: { status: true }
        }
      }
    })

    const stats = members.map(m => {
      const counts = m.attendance.reduce((acc, curr) => {
        acc[curr.status] = (acc[curr.status] || 0) + 1
        return acc
      }, {})

      return {
        id: m.id, studentId: m.studentId, name: m.name, color: m.color,
        phone: m.phone, avatar: m.avatar, status: m.status,
        present: counts['present'] || 0,
        late: counts['late'] || 0,
        absent: counts['absent'] || 0,
        excused: counts['excused'] || 0,
        total: m.attendance.length
      }
    })
    res.json(stats)
  } catch (e) {
    res.status(500).json({ error: 'Internal Server Error' })
  }
})

// GET /api/members/classmates
router.get('/classmates', verifyToken, async (req, res) => {
  if (!['member', 'admin'].includes(req.user.role)) return res.status(403).json({ error: 'Unauthorized' })
  const members = await prisma.member.findMany({
    where: { roomId: req.user.roomId, status: 'approved' },
    orderBy: { studentId: 'asc' },
    select: { id:true, studentId:true, name:true, color:true, avatar:true }
  })
  res.json(members)
})

// POST /api/members
router.post('/', verifyToken, requireAdmin, async (req, res) => {
  const { name, password, phone, note } = req.body
  if (!name || !password)
    return res.status(400).json({ error: 'ກະລຸນາໃສ່ຂໍ້ມູນໃຫ້ຄົບ' })

  // Auto-generate studentId
  let studentId
  const roomMembers = await prisma.member.findMany({
    where: { roomId: req.user.roomId },
    select: { studentId: true }
  })
  let maxNum = 0
  for (const m of roomMembers) {
    const match = m.studentId.match(/^STU(\d+)$/)
    if (match) maxNum = Math.max(maxNum, parseInt(match[1]))
  }
  studentId = `STU${String(maxNum + 1).padStart(3, '0')}`

  const member = await prisma.member.create({
    data: {
      studentId,
      name, password: await bcrypt.hash(password, 10),
      color: randomColor(),
      phone, note,
      roomId: req.user.roomId,
      status: 'approved'
    }
  })
  res.status(201).json({ id:member.id, studentId:member.studentId, name:member.name, color:member.color })
})

// PATCH /api/members/:id/approve
router.patch('/:id/approve', verifyToken, requireAdmin, async (req, res) => {
  const member = await updateMemberInRoom(
    req.params.id,
    req.user.roomId,
    { status: 'approved' },
    { id:true, roomId:true, studentId:true, name:true, status:true }
  )
  if (!member) return res.status(404).json({ error: 'Member not found' })
  await notifyMember(member, {
    type: 'member_approved',
    title: 'Registration approved',
    message: 'Your account has been approved. You can now sign in.',
    link: '/scan'
  })
  res.json(member)
})

// PATCH /api/members/:id/reject
router.patch('/:id/reject', verifyToken, requireAdmin, async (req, res) => {
  const { reason } = req.body || {}
  const cleanReason = typeof reason === 'string' ? reason.trim() : ''
  const member = await updateMemberInRoom(
    req.params.id,
    req.user.roomId,
    { status: 'rejected', note: cleanReason || null },
    { id:true, roomId:true, studentId:true, name:true, status:true, note:true }
  )
  if (!member) return res.status(404).json({ error: 'Member not found' })
  await notifyMember(member, {
    type: 'member_rejected',
    title: 'Registration rejected',
    message: cleanReason
      ? `Your registration was rejected: ${cleanReason}`
      : 'Your registration was rejected. Please contact your class admin.',
    link: '/login'
  })
  res.json(member)
})

// PATCH /api/members/:id
router.patch('/:id', verifyToken, requireAdmin, async (req, res) => {
  const { name, password, phone, note, status, avatarBase64 } = req.body
  const existing = await prisma.member.findFirst({
    where: { id: req.params.id, roomId: req.user.roomId },
    select: { id: true, isAdmin: true }
  })
  if (!existing) return res.status(404).json({ error: 'Member not found' })
  if (existing.isAdmin) return res.status(403).json({ error: 'ບໍ່ສາມາດແກ້ໄຂຂໍ້ມູນຫົວໜ້າຫ້ອງໄດ້' })

  const data = {}
  if (name) data.name = name
  if (password) data.password = await bcrypt.hash(password, 10)
  // color is intentionally NOT updatable — assigned once at creation
  if (phone !== undefined) data.phone = phone
  if (note !== undefined) data.note = note
  if (status) data.status = status
  if (avatarBase64) {
    const dir = path.join(process.cwd(), 'uploads', 'avatars')
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true })
    const ext = avatarBase64.match(/^data:image\/(png|jpe?g|gif|webp)/i)?.[1] || 'jpg'
    const filename = `${req.params.id}_${Date.now()}.${ext}`
    fs.writeFileSync(path.join(dir, filename), Buffer.from(avatarBase64.replace(/^data:image\/\w+;base64,/, ''), 'base64'))
    data.avatar = `/uploads/avatars/${filename}`
  }
  const member = await prisma.member.update({
    where: { id: req.params.id },
    data,
    select: { id:true, studentId:true, name:true, color:true, phone:true, avatar:true, status:true }
  })
  res.json(member)
})

// DELETE /api/members/:id
router.delete('/:id', verifyToken, requireAdmin, async (req, res) => {
  const existing = await prisma.member.findFirst({
    where: { id: req.params.id, roomId: req.user.roomId },
    select: { id: true, isAdmin: true }
  })
  if (!existing) return res.status(404).json({ error: 'Member not found' })
  if (existing.isAdmin) return res.status(403).json({ error: 'ບໍ່ສາມາດລຶບຫົວໜ້າຫ້ອງໄດ້' })

  await prisma.member.delete({
    where: { id: req.params.id }
  })
  res.json({ ok: true })
})

export default router
