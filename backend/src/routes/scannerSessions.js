import { Router } from 'express'
import prisma from '../lib/prisma.js'
import { verifyToken, requireAdmin } from '../middleware/auth.js'
import { authLimiter } from '../middleware/security.js'
import { logger } from '../utils/logger.js'
import { notifyAdmin } from '../utils/notifications.js'

const router = Router()
router.use(authLimiter)

// ─────────────────────────────────────────────
// HELPERS
// ─────────────────────────────────────────────

/**
 * Derive the logical status of a session based on:
 * - The stored status field (REJECTED, CANCELLED, EXPIRED)
 * - The current server time relative to startTime / endTime
 * Returns a string: PENDING | ACCEPTED | ACTIVE | REJECTED | CANCELLED | EXPIRED
 */
function resolveStatus(session, now = new Date()) {
  // Terminal statuses are final
  if (['REJECTED', 'CANCELLED', 'EXPIRED'].includes(session.status)) {
    return session.status
  }
  // If endTime has passed, session is expired regardless of stored status
  if (now >= session.endTime) {
    return 'EXPIRED'
  }
  // If ACTIVE or ACCEPTED+within window → ACTIVE
  if (session.status === 'ACTIVE' || session.status === 'ACCEPTED') {
    if (now >= session.startTime) return 'ACTIVE'
    return 'ACCEPTED'
  }
  // PENDING: if past end time it's expired, else still pending
  return 'PENDING'
}

/**
 * Persists the resolved logical status back to DB if it differs from stored status.
 * Returns the updated (or unchanged) session.
 */
async function syncStatus(session, now = new Date()) {
  const logical = resolveStatus(session, now)
  if (logical !== session.status) {
    const updateData = { status: logical }
    if (logical === 'EXPIRED') updateData.expiredAt = now
    const updated = await prisma.scannerSession.update({
      where: { id: session.id },
      data: updateData
    })
    return { ...session, ...updated }
  }
  return session
}

/** Checks if the authenticated user is the Primary Admin of a room */
async function getAdminMember(roomId, memberId) {
  if (memberId) {
    return prisma.member.findFirst({
      where: { id: memberId, roomId, isAdmin: true, status: 'approved' }
    })
  }
  return prisma.member.findFirst({
    where: { roomId, isAdmin: true, status: 'approved' }
  })
}

// ─────────────────────────────────────────────
// ADMIN ENDPOINTS
// ─────────────────────────────────────────────

/**
 * POST /api/scanner-sessions
 * Admin creates a scanner invitation for a Room Member.
 * Body: { roomId, memberId, startTime (ISO), endTime (ISO) }
 */
router.post('/', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { roomId, memberId, startTime, endTime } = req.body
    const adminRoomId = req.user.roomId

    // IDOR check: confirm room ID matches authenticated admin's room if supplied
    if (roomId && roomId !== adminRoomId) {
      return res.status(403).json({ error: 'Cannot create scanner session for another room' })
    }

    if (!memberId || !startTime || !endTime) {
      return res.status(400).json({ error: 'memberId, startTime and endTime are required' })
    }

    const start = new Date(startTime)
    const end = new Date(endTime)
    const now = new Date()

    if (isNaN(start.getTime()) || isNaN(end.getTime())) {
      return res.status(400).json({ error: 'Invalid startTime or endTime' })
    }
    if (end <= start) {
      return res.status(400).json({ error: 'endTime must be after startTime' })
    }
    if (end <= now) {
      return res.status(400).json({ error: 'endTime must be in the future' })
    }

    // Security: Confirm requesting user is the Primary Admin of this room
    const adminMember = await getAdminMember(adminRoomId, req.user.memberId)
    if (!adminMember) {
      return res.status(403).json({ error: 'You are not the Primary Admin of this room' })
    }

    // Validate selected member belongs to the same room
    const targetMember = await prisma.member.findFirst({
      where: { id: memberId, roomId: adminRoomId }
    })
    if (!targetMember || targetMember.status !== 'approved') {
      return res.status(404).json({ error: 'Member not found in this room, or is not approved' })
    }
    if (targetMember.isAdmin) {
      return res.status(400).json({ error: 'Cannot grant scanner access to an Admin' })
    }
    if (memberId === adminMember.id) {
      return res.status(400).json({ error: 'Admin cannot grant scanner access to themselves' })
    }

    // Use Prisma transaction to atomically cancel existing active/pending sessions and create the new session
    const session = await prisma.$transaction(async (tx) => {
      const existing = await tx.scannerSession.findMany({
        where: {
          roomId: adminRoomId,
          status: { in: ['PENDING', 'ACCEPTED', 'ACTIVE'] }
        }
      })
      if (existing.length > 0) {
        await tx.scannerSession.updateMany({
          where: { id: { in: existing.map(s => s.id) } },
          data: { status: 'CANCELLED', cancelledAt: now }
        })
      }

      const createdSession = await tx.scannerSession.create({
        data: {
          roomId: adminRoomId,
          adminId: adminMember.id,
          memberId,
          startTime: start,
          endTime: end,
          status: 'PENDING'
        },
        include: {
          member: { select: { id: true, name: true, studentId: true, color: true, avatar: true } },
          admin: { select: { id: true, name: true } },
          room: { select: { id: true, name: true, code: true } }
        }
      })

      await tx.notification.create({
        data: {
          roomId: adminRoomId,
          memberId,
          recipientRole: 'member',
          type: 'scanner_invitation',
          title: '📷 QR Scanner Invitation',
          message: `Admin has granted you temporary Scanner access for ${createdSession.room.name}.`,
          link: '/scan'
        }
      })

      return createdSession
    })

    logger.info(`[ScannerSession] Created session ${session.id} for member ${targetMember.name} in room ${adminRoomId}`)

    return res.status(201).json({ ...session, logicalStatus: 'PENDING' })
  } catch (e) {
    logger.error(`POST /api/scanner-sessions error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'Failed to create scanner session' })
  }
})

/**
 * GET /api/scanner-sessions/current
 * Admin: Get currently relevant scanner session for their room (PENDING | ACCEPTED | ACTIVE).
 */
router.get('/current', verifyToken, requireAdmin, async (req, res) => {
  try {
    const adminMember = await getAdminMember(req.user.roomId, req.user.memberId)
    if (!adminMember) {
      return res.status(403).json({ error: 'You are not the Primary Admin of this room' })
    }

    const now = new Date()
    const session = await prisma.scannerSession.findFirst({
      where: {
        roomId: req.user.roomId,
        status: { in: ['PENDING', 'ACCEPTED', 'ACTIVE'] }
      },
      orderBy: { createdAt: 'desc' },
      include: {
        member: { select: { id: true, name: true, studentId: true, color: true, avatar: true } },
        admin: { select: { id: true, name: true } },
        room: { select: { id: true, name: true, code: true } }
      }
    })

    if (!session) {
      return res.json({ session: null })
    }

    // Auto-expire if end time has passed
    if (now >= session.endTime) {
      await prisma.scannerSession.update({
        where: { id: session.id },
        data: { status: 'EXPIRED', expiredAt: now }
      })
      return res.json({ session: null })
    }

    const logical = resolveStatus(session, now)
    return res.json({ session: { ...session, logicalStatus: logical } })
  } catch (e) {
    logger.error(`GET /api/scanner-sessions/current error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'Failed to fetch current scanner session' })
  }
})

/**
 * GET /api/scanner-sessions/room
 * Admin: Get current/recent scanner sessions for their room.
 */
router.get('/room', verifyToken, requireAdmin, async (req, res) => {
  try {
    const adminMember = await getAdminMember(req.user.roomId, req.user.memberId)
    if (!adminMember) {
      return res.status(403).json({ error: 'You are not an authorized Admin of this room' })
    }

    const now = new Date()
    const sessions = await prisma.scannerSession.findMany({
      where: { roomId: req.user.roomId },
      orderBy: { createdAt: 'desc' },
      take: 20,
      include: {
        member: { select: { id: true, name: true, studentId: true, color: true, avatar: true } },
        admin: { select: { id: true, name: true } }
      }
    })

    // Sync expired sessions in DB
    const synced = await Promise.all(sessions.map(s => syncStatus(s, now)))

    return res.json(synced.map(s => ({ ...s, logicalStatus: resolveStatus(s, now) })))
  } catch (e) {
    logger.error(`GET /api/scanner-sessions/room error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'Failed to fetch scanner sessions' })
  }
})

/**
 * GET /api/scanner-sessions/broadcast
 * Member: Get the scanner assignment currently announced for their room.
 *
 * This is room-scoped so members know when to show their Personal QR to the
 * scanner selected by Admin. The server remains authoritative for expiry.
 */
router.get('/broadcast', verifyToken, async (req, res) => {
  try {
    if (req.user.role !== 'member') {
      return res.json({ session: null })
    }

    const now = new Date()
    const session = await prisma.scannerSession.findFirst({
      where: {
        roomId: req.user.roomId,
        status: { in: ['PENDING', 'ACCEPTED', 'ACTIVE'] }
      },
      orderBy: { createdAt: 'desc' },
      include: {
        member: { select: { id: true, name: true, studentId: true } }
      }
    })

    if (!session) return res.json({ session: null })

    const synced = await syncStatus(session, now)
    const logicalStatus = resolveStatus(synced, now)
    if (['EXPIRED', 'CANCELLED', 'REJECTED'].includes(logicalStatus)) {
      return res.json({ session: null })
    }

    return res.json({
      session: {
        id: synced.id,
        member: synced.member,
        startTime: synced.startTime,
        endTime: synced.endTime,
        logicalStatus
      }
    })
  } catch (e) {
    logger.error(`GET /api/scanner-sessions/broadcast error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'Failed to fetch scanner announcement' })
  }
})

/**
 * POST /api/scanner-sessions/:id/cancel
 * Admin: Cancel a PENDING, ACCEPTED, or ACTIVE scanner session.
 */
router.post('/:id/cancel', verifyToken, requireAdmin, async (req, res) => {
  try {
    const now = new Date()
    const session = await prisma.scannerSession.findFirst({
      where: { id: req.params.id, roomId: req.user.roomId }
    })

    if (!session) return res.status(404).json({ error: 'Scanner session not found' })

    // Confirm requester is the Primary Admin of this room
    const adminMember = await getAdminMember(req.user.roomId, req.user.memberId)
    if (!adminMember) {
      return res.status(403).json({ error: 'Only the Primary Admin can cancel scanner sessions' })
    }

    // Auto-expire if past end time
    if (now >= session.endTime) {
      if (session.status !== 'EXPIRED') {
        await prisma.scannerSession.update({
          where: { id: session.id },
          data: { status: 'EXPIRED', expiredAt: now }
        })
      }
      return res.status(409).json({ error: 'Cannot cancel an expired scanner session' })
    }

    if (session.status === 'CANCELLED') {
      return res.status(409).json({ error: 'Session is already CANCELLED' })
    }
    if (session.status === 'REJECTED') {
      return res.status(409).json({ error: 'Cannot cancel a rejected scanner session' })
    }
    if (!['PENDING', 'ACCEPTED', 'ACTIVE'].includes(session.status)) {
      return res.status(409).json({ error: `Cannot cancel a session that is ${session.status}` })
    }

    // Atomic update to ensure race-condition safety
    const updatedCount = await prisma.scannerSession.updateMany({
      where: {
        id: session.id,
        roomId: req.user.roomId,
        status: { in: ['PENDING', 'ACCEPTED', 'ACTIVE'] },
        endTime: { gt: now }
      },
      data: {
        status: 'CANCELLED',
        cancelledAt: now
      }
    })

    if (updatedCount.count === 0) {
      const latest = await prisma.scannerSession.findUnique({ where: { id: session.id } })
      return res.status(409).json({ error: `Cannot cancel session because it is currently ${latest?.status || 'invalid'}` })
    }

    const updated = await prisma.scannerSession.findUnique({
      where: { id: session.id },
      include: {
        member: { select: { id: true, name: true, studentId: true, color: true, avatar: true } },
        admin: { select: { id: true, name: true } },
        room: { select: { id: true, name: true, code: true } }
      }
    })

    logger.info(`[ScannerSession] Cancelled session ${session.id} in room ${req.user.roomId}`)
    return res.json({ ...updated, logicalStatus: 'CANCELLED' })
  } catch (e) {
    logger.error(`POST /api/scanner-sessions/:id/cancel error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'Failed to cancel scanner session' })
  }
})

// ─────────────────────────────────────────────
// MEMBER ENDPOINTS
// ─────────────────────────────────────────────

/**
 * GET /api/scanner-sessions/my-invitation
 * Member: Get their own pending/recent scanner invitation.
 * Auto-syncs status if expired.
 */
router.get('/my-invitation', verifyToken, async (req, res) => {
  try {
    if (req.user.role !== 'member') {
      return res.status(403).json({ error: 'Members only' })
    }

    const now = new Date()
    const session = await prisma.scannerSession.findFirst({
      where: {
        memberId: req.user.memberId,
        roomId: req.user.roomId,
        status: { in: ['PENDING', 'ACCEPTED', 'ACTIVE'] }
      },
      orderBy: { createdAt: 'desc' },
      include: {
        room: { select: { id: true, name: true, code: true } },
        admin: { select: { id: true, name: true } }
      }
    })

    if (!session) return res.json({ invitation: null })

    const synced = await syncStatus(session, now)
    const logical = resolveStatus(synced, now)

    // If now expired or cancelled, return no active invitation
    if (['EXPIRED', 'CANCELLED', 'REJECTED'].includes(logical)) {
      return res.json({ invitation: null })
    }

    return res.json({ invitation: { ...synced, logicalStatus: logical } })
  } catch (e) {
    logger.error(`GET /api/scanner-sessions/my-invitation error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'Failed to fetch invitation' })
  }
})

/**
 * GET /api/scanner-sessions/active
 * Member: Check if they currently have an ACTIVE scanner session.
 *
 * Server is authoritative — client time is never trusted.
 * Evaluates: startTime <= now < endTime  (inclusive start, exclusive end)
 *
 * Membership is verified via req.user.roomId from the JWT, which was already
 * re-validated against the DB by verifyToken middleware.
 *
 * Returns:
 *   { active: true,  session: { ...fields, logicalStatus: 'ACTIVE' } }   — within window
 *   { active: false, session: { ...fields, logicalStatus: 'ACCEPTED' } } — accepted, before start
 *   { active: false, session: null }                                       — no valid session
 */
router.get('/active', verifyToken, async (req, res) => {
  try {
    // Admins / super-admins do not have scanner access as Members
    if (req.user.role !== 'member') {
      return res.json({ active: false, session: null })
    }

    // Server's authoritative current time
    const now = new Date()

    // ── 1. Fetch the most recent non-terminal session ────────────────────────
    // Scope by BOTH memberId AND roomId from the verified JWT to prevent IDOR:
    // a member cannot accidentally (or maliciously) see sessions belonging to
    // another member or another room, even if DB records exist.
    const session = await prisma.scannerSession.findFirst({
      where: {
        memberId: req.user.memberId,
        roomId: req.user.roomId,
        status: { in: ['ACCEPTED', 'ACTIVE'] }
      },
      orderBy: { createdAt: 'desc' },
      include: {
        room: { select: { id: true, name: true, code: true } },
        admin: { select: { id: true, name: true } }
      }
    })

    // No non-terminal session exists for this member in their room
    if (!session) return res.json({ active: false, session: null })

    // ── 2. Compute logical status using server time — no DB mutation needed ──
    // resolveStatus() is a pure function that evaluates start/end times and
    // the stored status without writing to the database.
    const logical = resolveStatus(session, now)

    // Any terminal state (EXPIRED, CANCELLED, REJECTED) means no access.
    // Note: CANCELLED and REJECTED sessions would not have been returned by the
    // query above (they are not ACCEPTED or ACTIVE), but ACCEPTED/ACTIVE sessions
    // may have logically expired since they were last persisted, so we must check.
    if (['EXPIRED', 'CANCELLED', 'REJECTED'].includes(logical)) {
      return res.json({ active: false, session: null })
    }

    // ── 3. Active window: startTime <= now < endTime ─────────────────────────
    if (logical === 'ACTIVE') {
      const scannedTodayCount = await prisma.attendanceRecord.count({
        where: {
          scannerSessionId: session.id
        }
      })
      return res.json({
        active: true,
        session: { ...session, logicalStatus: 'ACTIVE', scannedTodayCount }
      })
    }

    // ── 4. Accepted but start time has not yet arrived ───────────────────────
    // logical === 'ACCEPTED': session was accepted but startTime > now.
    // Return as non-active so the frontend can show the "Starts at HH:mm" state.
    return res.json({
      active: false,
      session: { ...session, logicalStatus: 'ACCEPTED' }
    })
  } catch (e) {
    logger.error(`GET /api/scanner-sessions/active error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'Failed to check active session' })
  }
})

/**
 * POST /api/scanner-sessions/:id/accept
 * Member: Accept a PENDING invitation.
 */
/**
 * POST /api/scanner-sessions/:id/accept
 * Member: Accept a PENDING scanner invitation.
 */
router.post('/:id/accept', verifyToken, async (req, res) => {
  try {
    if (req.user.role !== 'member') {
      return res.status(403).json({ error: 'Only members can accept scanner invitations' })
    }

    const session = await prisma.scannerSession.findFirst({
      where: {
        id: req.params.id,
        memberId: req.user.memberId,
        roomId: req.user.roomId
      },
      include: {
        room: { select: { id: true, name: true } }
      }
    })

    if (!session) return res.status(404).json({ error: 'Scanner session not found' })

    if (session.status !== 'PENDING') {
      return res.status(409).json({ error: `Cannot accept a session that is ${session.status}` })
    }

    const now = new Date()

    // Check if end time has already passed (invitation expired before acceptance)
    if (now >= session.endTime) {
      await prisma.scannerSession.update({
        where: { id: session.id },
        data: { status: 'EXPIRED', expiredAt: now }
      })
      return res.status(410).json({ error: 'This invitation has already expired' })
    }

    // Determine new status: ACTIVE if already within window, ACCEPTED if not yet started
    const newStatus = now >= session.startTime ? 'ACTIVE' : 'ACCEPTED'

    // Atomic update to guard against race conditions (e.g. concurrent accept/reject)
    const updatedCount = await prisma.scannerSession.updateMany({
      where: {
        id: session.id,
        memberId: req.user.memberId,
        roomId: req.user.roomId,
        status: 'PENDING'
      },
      data: {
        status: newStatus,
        acceptedAt: now
      }
    })

    if (updatedCount.count === 0) {
      const current = await prisma.scannerSession.findUnique({ where: { id: session.id } })
      return res.status(409).json({ error: `Cannot accept session because it is currently ${current?.status || 'invalid'}` })
    }

    const updated = await prisma.scannerSession.findUnique({
      where: { id: session.id },
      include: {
        room: { select: { id: true, name: true, code: true } },
        admin: { select: { id: true, name: true } }
      }
    })

    logger.info(`[ScannerSession] Member ${req.user.memberId} accepted session ${session.id} → ${newStatus}`)
    return res.json({ ...updated, logicalStatus: newStatus })
  } catch (e) {
    logger.error(`POST /api/scanner-sessions/:id/accept error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'Failed to accept scanner session' })
  }
})

/**
 * POST /api/scanner-sessions/:id/reject
 * Member: Reject a PENDING scanner invitation.
 */
router.post('/:id/reject', verifyToken, async (req, res) => {
  try {
    if (req.user.role !== 'member') {
      return res.status(403).json({ error: 'Only members can reject scanner invitations' })
    }

    const session = await prisma.scannerSession.findFirst({
      where: {
        id: req.params.id,
        memberId: req.user.memberId,
        roomId: req.user.roomId
      }
    })

    if (!session) return res.status(404).json({ error: 'Scanner session not found' })

    if (session.status !== 'PENDING') {
      return res.status(409).json({ error: `Cannot reject a session that is ${session.status}` })
    }

    const now = new Date()

    // Check if end time has already passed
    if (now >= session.endTime) {
      await prisma.scannerSession.update({
        where: { id: session.id },
        data: { status: 'EXPIRED', expiredAt: now }
      })
      return res.status(410).json({ error: 'This invitation has already expired' })
    }

    // Atomic update to guard against race conditions (e.g. concurrent accept/reject)
    const updatedCount = await prisma.scannerSession.updateMany({
      where: {
        id: session.id,
        memberId: req.user.memberId,
        roomId: req.user.roomId,
        status: 'PENDING'
      },
      data: {
        status: 'REJECTED'
      }
    })

    if (updatedCount.count === 0) {
      const current = await prisma.scannerSession.findUnique({ where: { id: session.id } })
      return res.status(409).json({ error: `Cannot reject session because it is currently ${current?.status || 'invalid'}` })
    }

    const updated = await prisma.scannerSession.findUnique({ where: { id: session.id } })

    logger.info(`[ScannerSession] Member ${req.user.memberId} rejected session ${session.id}`)
    return res.json({ ...updated, logicalStatus: 'REJECTED' })
  } catch (e) {
    logger.error(`POST /api/scanner-sessions/:id/reject error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'Failed to reject scanner session' })
  }
})

// ─────────────────────────────────────────────
// SUPER ADMIN ENDPOINTS
// ─────────────────────────────────────────────

/**
 * GET /api/scanner-sessions/super/room/:roomId
 * Super Admin monitoring: Get scanner sessions for a specific room.
 */
router.get('/super/room/:roomId', verifyToken, async (req, res) => {
  try {
    if (req.user.role !== 'superadmin') {
      return res.status(403).json({ error: 'Super Admin only' })
    }

    const now = new Date()
    const sessions = await prisma.scannerSession.findMany({
      where: { roomId: req.params.roomId },
      orderBy: { createdAt: 'desc' },
      take: 50,
      include: {
        member: { select: { id: true, name: true, studentId: true } },
        admin: { select: { id: true, name: true } },
        room: { select: { id: true, name: true, code: true } }
      }
    })

    return res.json(sessions.map(s => ({ ...s, logicalStatus: resolveStatus(s, now) })))
  } catch (e) {
    logger.error(`GET /api/scanner-sessions/super/room/:roomId error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'Failed to fetch scanner sessions' })
  }
})

export default router
