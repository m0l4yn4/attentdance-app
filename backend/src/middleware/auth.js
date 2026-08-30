// backend/src/middleware/auth.js
import jwt from 'jsonwebtoken'
import prisma from '../lib/prisma.js'



export async function verifyToken(req, res, next) {
  const auth = req.headers.authorization
  if (!auth?.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'No token provided' })
  }

  try {
    const decoded = jwt.verify(auth.slice(7), process.env.JWT_SECRET)
    
    // Security check: Verify user still exists in DB
    if (decoded.role === 'member') {
      const user = await prisma.member.findUnique({ where: { id: decoded.memberId } })
      if (!user) return res.status(401).json({ error: 'User inactive or not found' })
      if (user.status !== 'approved') return res.status(403).json({ error: 'Member not approved in this room' })
    } else if (decoded.role === 'admin') {
      const room = await prisma.room.findUnique({ where: { id: decoded.roomId } })
      if (!room) return res.status(401).json({ error: 'Room not found' })
    } else if (decoded.role === 'superadmin') {
      if (process.env.SUPER_ADMIN_PASSWORD === undefined) return res.status(500).json({ error: 'Security config missing' })
    }

    req.user = decoded
    next()
  } catch (err) {
    res.status(401).json({ error: 'Invalid or expired token' })
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin' && req.user?.role !== 'superadmin') {
    return res.status(403).json({ error: 'Admin only' })
  }
  if (req.user?.role === 'superadmin' && !req.user.roomId) {
    req.user.roomId = req.query.roomId || req.body.roomId || null
  }
  next()
}

export function requireSuperAdmin(req, res, next) {
  if (req.user?.role !== 'superadmin') {
    return res.status(403).json({ error: 'Super admin only' })
  }
  next()
}

/**
 * Middleware: Requires that the authenticated user is an approved Member
 * with a valid active ScannerSession in their room.
 * Enforces:
 * - Room membership & member status = 'approved'
 * - Scanner session in ['ACCEPTED', 'ACTIVE']
 * - Server time boundary: startTime <= now < endTime (inclusive start, exclusive end)
 * - Non-cancelled & non-rejected
 * - Prevents session ID tampering / cross-member session hijacking
 */
export async function requireActiveScannerSession(req, res, next) {
  try {
    if (req.user?.role !== 'member') {
      return res.status(403).json({ error: 'Only members with scanner permission can use this endpoint' })
    }
    if (!req.user?.memberId || !req.user?.roomId) {
      return res.status(403).json({ error: 'Account not linked to a member record' })
    }

    // 1. Verify user still exists in DB and is approved in room
    const member = await prisma.member.findFirst({
      where: {
        id: req.user.memberId,
        roomId: req.user.roomId,
        status: 'approved'
      }
    })
    if (!member) {
      return res.status(403).json({ error: 'Member not found or not approved in this room' })
    }

    const now = new Date()

    // 2. Fetch the most recent ACCEPTED or ACTIVE scanner session for this member & room
    const session = await prisma.scannerSession.findFirst({
      where: {
        memberId: req.user.memberId,
        roomId: req.user.roomId,
        status: { in: ['ACCEPTED', 'ACTIVE'] }
      },
      orderBy: { createdAt: 'desc' }
    })

    if (!session) {
      return res.status(403).json({ error: 'Active Scanner permission required' })
    }

    // 3. If client passed a sessionId in body/query, verify it belongs to this member & session
    const clientSessionId = req.body?.sessionId || req.query?.sessionId
    if (clientSessionId && clientSessionId !== session.id) {
      return res.status(403).json({ error: 'Invalid or mismatched scanner session' })
    }

    // 4. Server time boundary check: startTime <= now < endTime
    if (now < session.startTime) {
      return res.status(403).json({
        error: `Scanner session has not started yet. Starts at ${session.startTime.toISOString()}`,
        code: 'SCANNER_NOT_STARTED'
      })
    }

    if (now >= session.endTime) {
      // Auto-update expired status in DB if needed
      if (session.status !== 'EXPIRED') {
        await prisma.scannerSession.update({
          where: { id: session.id },
          data: { status: 'EXPIRED', expiredAt: now }
        })
      }
      return res.status(403).json({ error: 'Your Scanner session has expired', code: 'SCANNER_EXPIRED' })
    }

    // Sync status to ACTIVE if it was ACCEPTED and is now within active window
    if (session.status === 'ACCEPTED') {
      await prisma.scannerSession.update({
        where: { id: session.id },
        data: { status: 'ACTIVE' }
      })
      session.status = 'ACTIVE'
    }

    req.scannerSession = session
    next()
  } catch (e) {
    return res.status(500).json({ error: 'Failed to authorize scanner session' })
  }
}

