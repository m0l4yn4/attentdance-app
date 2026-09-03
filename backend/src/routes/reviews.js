import { Router } from 'express'
import prisma from '../lib/prisma.js'
import { verifyToken, requireSuperAdmin } from '../middleware/auth.js'
import { logAuditAction } from '../utils/auditLogger.js'

const router = Router()

function reviewAuthor(user) {
  if (user.role === 'member') {
    return {
      key: `member:${user.memberId}`,
      name: user.name || 'Member',
      avatar: user.avatar || null,
      role: 'member'
    }
  }

  if (user.role === 'admin') {
    return {
      key: `admin:${user.roomId}`,
      name: user.adminName || user.roomName || 'Admin',
      avatar: user.adminAvatar || null,
      role: 'admin'
    }
  }

  return null
}

function validateReview({ rating, message }) {
  const normalizedRating = Number(rating)
  if (!Number.isInteger(normalizedRating) || normalizedRating < 1 || normalizedRating > 5) {
    return { error: 'Rating must be between 1 and 5' }
  }
  if (message !== undefined && typeof message !== 'string') {
    return { error: 'Review message must be text' }
  }
  const normalizedMessage = message?.trim() || null
  if (normalizedMessage?.length > 1000) {
    return { error: 'Review message must be 1000 characters or fewer' }
  }
  return { rating: normalizedRating, message: normalizedMessage }
}

// Anyone can see published reviews, including visitors who have not logged in.
router.get('/', async (_req, res) => {
  const reviews = await prisma.review.findMany({ orderBy: { createdAt: 'desc' } })
  res.json(reviews)
})

// Lets a signed-in person see their immutable review without exposing author keys.
router.get('/mine', verifyToken, async (req, res) => {
  const author = reviewAuthor(req.user)
  if (!author) return res.status(403).json({ error: 'Only room users can review' })
  const review = await prisma.review.findUnique({ where: { authorKey: author.key } })
  res.json({ review })
})

// Creating is intentionally one-way. There is no author edit or delete route.
router.post('/', verifyToken, async (req, res) => {
  const author = reviewAuthor(req.user)
  if (!author) return res.status(403).json({ error: 'Only room users can review' })

  const input = validateReview(req.body || {})
  if (input.error) return res.status(400).json({ error: input.error })

  const existing = await prisma.review.findUnique({ where: { authorKey: author.key } })
  if (existing) return res.status(409).json({ error: 'You have already submitted a review', review: existing })

  const review = await prisma.review.create({
    data: {
      authorKey: author.key,
      authorName: author.name,
      authorAvatar: author.avatar,
      authorRole: author.role,
      rating: input.rating,
      message: input.message
    }
  })
  res.status(201).json(review)
})

// Super Admin can correct a published review. Deliberately no DELETE endpoint.
router.patch('/:id', verifyToken, requireSuperAdmin, async (req, res) => {
  const input = validateReview(req.body || {})
  if (input.error) return res.status(400).json({ error: input.error })

  const review = await prisma.review.update({
    where: { id: req.params.id },
    data: { rating: input.rating, message: input.message }
  }).catch(error => error.code === 'P2025' ? null : Promise.reject(error))

  if (!review) return res.status(404).json({ error: 'Review not found' })
  await logAuditAction({
    action: 'EDIT_REVIEW', actorRole: 'superadmin', actorName: 'Super Admin',
    details: { reviewId: review.id }, ipAddress: req.ip
  })
  res.json(review)
})

export default router
