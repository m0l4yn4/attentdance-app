import { Router } from 'express'
import prisma from '../lib/prisma.js'
import { verifyToken } from '../middleware/auth.js'

const router = Router()

function getScope(user) {
  if (user.role === 'admin') {
    return { roomId: user.roomId, recipientRole: 'admin' }
  }
  if (user.role === 'member') {
    return { memberId: user.memberId, recipientRole: 'member' }
  }
  return null
}

router.get('/', verifyToken, async (req, res) => {
  const scope = getScope(req.user)
  if (!scope) return res.status(403).json({ error: 'Unauthorized' })

  const take = Math.min(parseInt(req.query.limit || '30', 10) || 30, 50)
  const [items, unreadCount] = await Promise.all([
    prisma.notification.findMany({
      where: scope,
      orderBy: { createdAt: 'desc' },
      take
    }),
    prisma.notification.count({
      where: { ...scope, readAt: null }
    })
  ])

  res.json({ items, unreadCount })
})

router.patch('/read-all', verifyToken, async (req, res) => {
  const scope = getScope(req.user)
  if (!scope) return res.status(403).json({ error: 'Unauthorized' })

  const result = await prisma.notification.updateMany({
    where: { ...scope, readAt: null },
    data: { readAt: new Date() }
  })

  res.json({ ok: true, count: result.count })
})

router.patch('/:id/read', verifyToken, async (req, res) => {
  const scope = getScope(req.user)
  if (!scope) return res.status(403).json({ error: 'Unauthorized' })

  const existing = await prisma.notification.findFirst({
    where: { id: req.params.id, ...scope },
    select: { id: true }
  })
  if (!existing) return res.status(404).json({ error: 'Notification not found' })

  const item = await prisma.notification.update({
    where: { id: existing.id },
    data: { readAt: new Date() }
  })

  res.json(item)
})

export default router
