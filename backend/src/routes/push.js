import { Router } from 'express'
import prisma from '../lib/prisma.js'
import { verifyToken } from '../middleware/auth.js'
import { getVapidPublicKey } from '../utils/notifications.js'

const router = Router()

function getOwner(user) {
  if (user.role === 'admin') {
    return { roomId: user.roomId, memberId: user.memberId || null, recipientRole: 'admin' }
  }
  if (user.role === 'member') {
    return { roomId: user.roomId, memberId: user.memberId, recipientRole: 'member' }
  }
  return null
}

router.get('/public-key', (_, res) => {
  res.json({ publicKey: getVapidPublicKey() })
})

router.post('/subscribe', verifyToken, async (req, res) => {
  const owner = getOwner(req.user)
  if (!owner) return res.status(403).json({ error: 'Unauthorized' })

  const { subscription } = req.body
  const endpoint = subscription?.endpoint
  const p256dh = subscription?.keys?.p256dh
  const auth = subscription?.keys?.auth
  if (!endpoint || !p256dh || !auth) {
    return res.status(400).json({ error: 'Invalid push subscription' })
  }

  const saved = await prisma.pushSubscription.upsert({
    where: { endpoint },
    update: {
      ...owner,
      p256dh,
      auth,
      userAgent: req.headers['user-agent'] || null,
      updatedAt: new Date()
    },
    create: {
      ...owner,
      endpoint,
      p256dh,
      auth,
      userAgent: req.headers['user-agent'] || null
    }
  })

  res.status(201).json({ ok: true, id: saved.id })
})

router.delete('/subscribe', verifyToken, async (req, res) => {
  const owner = getOwner(req.user)
  if (!owner) return res.status(403).json({ error: 'Unauthorized' })

  const { endpoint } = req.body
  if (!endpoint) return res.status(400).json({ error: 'Missing endpoint' })

  await prisma.pushSubscription.deleteMany({
    where: { endpoint, recipientRole: owner.recipientRole, roomId: owner.roomId }
  })

  res.json({ ok: true })
})

export default router
