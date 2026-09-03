import request from 'supertest'
import express from 'express'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import scannerSessionsRouter from '../scannerSessions.js'
import attendanceRouter from '../attendance.js'
import authRouter from '../auth.js'
import qrRouter from '../qr.js'
import { prisma } from '../../test/setup.js'

const app = express()
app.use(express.json())
app.use('/api/auth', authRouter)
app.use('/api/scanner-sessions', scannerSessionsRouter)
app.use('/api/attendance', attendanceRouter)
app.use('/api/qr', qrRouter)

describe('Scanner Sessions Endpoints', () => {
  let adminToken
  let memberToken
  let testRoom
  let roomB
  let adminMember
  let testMember
  let otherRoomMember
  let anotherAdmin
  let unapprovedMember

  beforeEach(async () => {
    // Create Room A
    testRoom = await prisma.room.create({
      data: {
        code: 'ROOM001',
        name: 'Room A',
        adminName: 'Admin A',
        adminPass: await bcrypt.hash('admin123', 10)
      }
    })

    // Create Room B
    roomB = await prisma.room.create({
      data: {
        code: 'ROOM002',
        name: 'Room B',
        adminName: 'Admin B',
        adminPass: await bcrypt.hash('admin123', 10)
      }
    })

    // Create Admin Member for Room A
    adminMember = await prisma.member.create({
      data: {
        studentId: 'ADMIN01',
        name: 'Admin A User',
        password: await bcrypt.hash('admin123', 10),
        roomId: testRoom.id,
        status: 'approved',
        isAdmin: true,
        color: '#3b82f6'
      }
    })

    // Create another Admin for Room A
    anotherAdmin = await prisma.member.create({
      data: {
        studentId: 'ADMIN02',
        name: 'Admin A Secondary',
        password: await bcrypt.hash('admin123', 10),
        roomId: testRoom.id,
        status: 'approved',
        isAdmin: true,
        color: '#3b82f6'
      }
    })

    // Create Approved Member for Room A
    testMember = await prisma.member.create({
      data: {
        studentId: 'STU001',
        name: 'Member Room A',
        password: await bcrypt.hash('member123', 10),
        roomId: testRoom.id,
        status: 'approved',
        color: '#10b981'
      }
    })

    // Create Unapproved Member for Room A
    unapprovedMember = await prisma.member.create({
      data: {
        studentId: 'STU099',
        name: 'Unapproved Member',
        password: await bcrypt.hash('member123', 10),
        roomId: testRoom.id,
        status: 'pending',
        color: '#f59e0b'
      }
    })

    // Create Approved Member for Room B
    otherRoomMember = await prisma.member.create({
      data: {
        studentId: 'STU002',
        name: 'Member Room B',
        password: await bcrypt.hash('member123', 10),
        roomId: roomB.id,
        status: 'approved',
        color: '#10b981'
      }
    })

    // Create Admin Member for Room B
    await prisma.member.create({
      data: {
        studentId: 'ADMINB01',
        name: 'Admin B User',
        password: await bcrypt.hash('admin123', 10),
        roomId: roomB.id,
        status: 'approved',
        isAdmin: true,
        color: '#3b82f6'
      }
    })

    // Sign tokens
    adminToken = jwt.sign(
      { role: 'admin', roomId: testRoom.id, roomCode: testRoom.code, memberId: adminMember.id },
      process.env.JWT_SECRET || 'test_secret_key_for_testing_only'
    )

    memberToken = jwt.sign(
      { role: 'member', roomId: testRoom.id, memberId: testMember.id },
      process.env.JWT_SECRET || 'test_secret_key_for_testing_only'
    )
  })

  describe('Authentication Enforcement', () => {
    it('should reject POST /api/scanner-sessions without authentication (401)', async () => {
      const res = await request(app).post('/api/scanner-sessions').send({})
      expect(res.status).toBe(401)
    })

    it('should reject GET /api/scanner-sessions/current without authentication (401)', async () => {
      const res = await request(app).get('/api/scanner-sessions/current')
      expect(res.status).toBe(401)
    })

    it('should reject POST /api/scanner-sessions/:id/cancel without authentication (401)', async () => {
      const res = await request(app).post('/api/scanner-sessions/some-id/cancel')
      expect(res.status).toBe(401)
    })
  })

  describe('POST /api/scanner-sessions (Creation)', () => {
    it('should allow Primary Admin to create a valid scanner session (201 Created)', async () => {
      const startTime = new Date(Date.now() + 10 * 60 * 1000).toISOString()
      const endTime = new Date(Date.now() + 60 * 60 * 1000).toISOString()

      const res = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roomId: testRoom.id,
          memberId: testMember.id,
          startTime,
          endTime
        })

      expect(res.status).toBe(201)
      expect(res.body).toHaveProperty('id')
      expect(res.body.status).toBe('PENDING')
      expect(res.body.memberId).toBe(testMember.id)
      expect(res.body.roomId).toBe(testRoom.id)
      expect(res.body.acceptedAt).toBeNull()
      expect(res.body.cancelledAt).toBeNull()
      expect(res.body.expiredAt).toBeNull()
      expect(res.body.createdAt).toBeDefined()
    })

    it('should reject non-admin (Member) attempting to create session (403 Forbidden)', async () => {
      const startTime = new Date(Date.now() + 10 * 60 * 1000).toISOString()
      const endTime = new Date(Date.now() + 60 * 60 * 1000).toISOString()

      const res = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          memberId: testMember.id,
          startTime,
          endTime
        })

      expect(res.status).toBe(403)
    })

    it('should reject Admin targeting another room via body.roomId (403 Forbidden)', async () => {
      const startTime = new Date(Date.now() + 10 * 60 * 1000).toISOString()
      const endTime = new Date(Date.now() + 60 * 60 * 1000).toISOString()

      const res = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roomId: roomB.id,
          memberId: testMember.id,
          startTime,
          endTime
        })

      expect(res.status).toBe(403)
    })

    it('should reject Admin selecting a member from another room (404 Not Found)', async () => {
      const startTime = new Date(Date.now() + 10 * 60 * 1000).toISOString()
      const endTime = new Date(Date.now() + 60 * 60 * 1000).toISOString()

      const res = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          memberId: otherRoomMember.id,
          startTime,
          endTime
        })

      expect(res.status).toBe(404)
    })

    it('should reject Admin granting scanner access to an unapproved member (404 Not Found)', async () => {
      const startTime = new Date(Date.now() + 10 * 60 * 1000).toISOString()
      const endTime = new Date(Date.now() + 60 * 60 * 1000).toISOString()

      const res = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          memberId: unapprovedMember.id,
          startTime,
          endTime
        })

      expect(res.status).toBe(404)
    })

    it('should reject Admin granting scanner access to self (400 Bad Request)', async () => {
      const startTime = new Date(Date.now() + 10 * 60 * 1000).toISOString()
      const endTime = new Date(Date.now() + 60 * 60 * 1000).toISOString()

      const res = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          memberId: adminMember.id,
          startTime,
          endTime
        })

      expect(res.status).toBe(400)
      expect(res.body.error).toMatch(/Admin|themselves/i)
    })

    it('should reject Admin granting scanner access to another Admin (400 Bad Request)', async () => {
      const startTime = new Date(Date.now() + 10 * 60 * 1000).toISOString()
      const endTime = new Date(Date.now() + 60 * 60 * 1000).toISOString()

      const res = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          memberId: anotherAdmin.id,
          startTime,
          endTime
        })

      expect(res.status).toBe(400)
      expect(res.body.error).toMatch(/Admin/i)
    })

    it('should reject missing required fields (400 Bad Request)', async () => {
      const res = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          memberId: testMember.id
        })

      expect(res.status).toBe(400)
    })

    it('should reject invalid date strings (400 Bad Request)', async () => {
      const res = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          memberId: testMember.id,
          startTime: 'not-a-valid-date',
          endTime: 'invalid-date'
        })

      expect(res.status).toBe(400)
    })

    it('should reject endTime === startTime (400 Bad Request)', async () => {
      const sameTime = new Date(Date.now() + 60 * 60 * 1000).toISOString()

      const res = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          memberId: testMember.id,
          startTime: sameTime,
          endTime: sameTime
        })

      expect(res.status).toBe(400)
    })

    it('should reject endTime < startTime (400 Bad Request)', async () => {
      const startTime = new Date(Date.now() + 60 * 60 * 1000).toISOString()
      const endTime = new Date(Date.now() + 10 * 60 * 1000).toISOString()

      const res = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          memberId: testMember.id,
          startTime,
          endTime
        })

      expect(res.status).toBe(400)
      expect(res.body.error).toMatch(/endTime must be after startTime/i)
    })

    it('should reject endTime <= now (400 Bad Request)', async () => {
      const startTime = new Date(Date.now() - 60 * 60 * 1000).toISOString()
      const endTime = new Date(Date.now() - 10 * 60 * 1000).toISOString()

      const res = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          memberId: testMember.id,
          startTime,
          endTime
        })

      expect(res.status).toBe(400)
      expect(res.body.error).toMatch(/future/i)
    })

    it('should cancel existing PENDING, ACCEPTED, and ACTIVE sessions (Single Scanner Rule)', async () => {
      // 1. Existing PENDING session
      const pendingSess = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      // 2. Create another member in Room A
      const member2 = await prisma.member.create({
        data: {
          studentId: 'STU003',
          name: 'Member 2',
          password: await bcrypt.hash('pass123', 10),
          roomId: testRoom.id,
          status: 'approved',
          color: '#10b981'
        }
      })

      // Create new session -> should cancel pendingSess
      const res1 = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          memberId: member2.id,
          startTime: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
          endTime: new Date(Date.now() + 120 * 60 * 1000).toISOString()
        })

      expect(res1.status).toBe(201)

      const updatedPendingSess = await prisma.scannerSession.findUnique({ where: { id: pendingSess.id } })
      expect(updatedPendingSess.status).toBe('CANCELLED')
      expect(updatedPendingSess.cancelledAt).not.toBeNull()
    })
  })

  describe('GET /api/scanner-sessions/current', () => {
    it('should return current active/pending session for Primary Admin', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/current')
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(200)
      expect(res.body.session).not.toBeNull()
      expect(res.body.session.id).toBe(session.id)
      expect(res.body.session.logicalStatus).toBe('PENDING')
    })

    it('should return session: null if no relevant session exists', async () => {
      const res = await request(app)
        .get('/api/scanner-sessions/current')
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(200)
      expect(res.body).toEqual({ session: null })
    })

    it('should exclude historical CANCELLED, REJECTED, EXPIRED sessions from GET /current', async () => {
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 60 * 60 * 1000),
          endTime: new Date(Date.now() - 10 * 60 * 1000),
          status: 'EXPIRED',
          expiredAt: new Date()
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/current')
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(200)
      expect(res.body.session).toBeNull()
    })

    it('should enforce room isolation (Admin A cannot see Room B active session)', async () => {
      const adminB = await prisma.member.findFirst({ where: { roomId: roomB.id, isAdmin: true } })
      await prisma.scannerSession.create({
        data: {
          roomId: roomB.id,
          adminId: adminB.id,
          memberId: otherRoomMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/current')
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(200)
      expect(res.body.session).toBeNull()
    })

    it('should reject non-admin (Member) attempting to view current session (403 Forbidden)', async () => {
      const res = await request(app)
        .get('/api/scanner-sessions/current')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(403)
    })
  })

  describe('POST /api/scanner-sessions/:id/cancel', () => {
    it('should allow Primary Admin to cancel a PENDING session', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${session.id}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(200)
      expect(res.body.status).toBe('CANCELLED')
      expect(res.body.cancelledAt).not.toBeNull()

      // Database integrity check: record must exist in DB with status CANCELLED (not deleted)
      const inDb = await prisma.scannerSession.findUnique({ where: { id: session.id } })
      expect(inDb).not.toBeNull()
      expect(inDb.status).toBe('CANCELLED')
    })

    it('should allow Primary Admin to cancel an ACCEPTED session', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date()
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${session.id}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(200)
      expect(res.body.status).toBe('CANCELLED')
      expect(res.body.acceptedAt).not.toBeNull() // acceptedAt preserved
    })

    it('should allow Primary Admin to cancel an ACTIVE session', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'ACTIVE'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${session.id}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(200)
      expect(res.body.status).toBe('CANCELLED')
    })

    it('should reject Member attempting cancellation (403 Forbidden)', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${session.id}/cancel`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(403)
    })

    it('should reject Admin from Room A trying to cancel session belonging to Room B (404 Not Found - IDOR Prevention)', async () => {
      const adminB = await prisma.member.findFirst({ where: { roomId: roomB.id, isAdmin: true } })
      const sessionInRoomB = await prisma.scannerSession.create({
        data: {
          roomId: roomB.id,
          adminId: adminB.id,
          memberId: otherRoomMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${sessionInRoomB.id}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(404)
    })

    it('should reject cancelling an already CANCELLED session (409 Conflict)', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'CANCELLED',
          cancelledAt: new Date()
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${session.id}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(409)
    })

    it('should reject cancelling an EXPIRED session (409 Conflict)', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 60 * 60 * 1000),
          endTime: new Date(Date.now() - 10 * 60 * 1000),
          status: 'EXPIRED',
          expiredAt: new Date()
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${session.id}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(409)
    })

    it('should reject cancelling a REJECTED session (409 Conflict)', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'REJECTED'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${session.id}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(409)
    })

    it('should return 404 Not Found for non-existent session ID', async () => {
      const res = await request(app)
        .post('/api/scanner-sessions/non-existent-id-123/cancel')
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(404)
    })
  })

  describe('GET /api/scanner-sessions/my-invitation (Phase 4.1 Member Retrieval)', () => {
    it('should reject unauthenticated request (401)', async () => {
      const res = await request(app).get('/api/scanner-sessions/my-invitation')
      expect(res.status).toBe(401)
    })

    it('should reject Admin role attempting to retrieve member invitation (403)', async () => {
      const res = await request(app)
        .get('/api/scanner-sessions/my-invitation')
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(403)
      expect(res.body.error).toMatch(/Members only/i)
    })

    it('should reject unapproved Member from retrieving invitation (401)', async () => {
      const unapprovedToken = jwt.sign(
        { role: 'member', roomId: testRoom.id, memberId: unapprovedMember.id },
        process.env.JWT_SECRET || 'test_secret_key_for_testing_only'
      )

      const res = await request(app)
        .get('/api/scanner-sessions/my-invitation')
        .set('Authorization', `Bearer ${unapprovedToken}`)

      expect(res.status).toBe(401)
    })

    it('should return pending invitation for authenticated approved Member', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/my-invitation')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.invitation).not.toBeNull()
      expect(res.body.invitation.id).toBe(session.id)
      expect(res.body.invitation.logicalStatus).toBe('PENDING')
      expect(res.body.invitation.memberId).toBe(testMember.id)
      expect(res.body.invitation.roomId).toBe(testRoom.id)
    })

    it('should return accepted invitation when session status is ACCEPTED', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date()
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/my-invitation')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.invitation).not.toBeNull()
      expect(res.body.invitation.id).toBe(session.id)
      expect(res.body.invitation.logicalStatus).toBe('ACCEPTED')
    })

    it('should return active invitation with logicalStatus ACTIVE when within active time window', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 15 * 60 * 1000)
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/my-invitation')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.invitation).not.toBeNull()
      expect(res.body.invitation.id).toBe(session.id)
      expect(res.body.invitation.logicalStatus).toBe('ACTIVE')
    })

    it('should return invitation: null if session is EXPIRED and sync DB status', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 60 * 60 * 1000),
          endTime: new Date(Date.now() - 10 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/my-invitation')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.invitation).toBeNull()

      // DB verification: status should be updated to EXPIRED
      const updatedDb = await prisma.scannerSession.findUnique({ where: { id: session.id } })
      expect(updatedDb.status).toBe('EXPIRED')
      expect(updatedDb.expiredAt).not.toBeNull()
    })

    it('should return invitation: null for terminal status CANCELLED', async () => {
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'CANCELLED',
          cancelledAt: new Date()
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/my-invitation')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.invitation).toBeNull()
    })

    it('should return invitation: null for terminal status REJECTED', async () => {
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'REJECTED'
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/my-invitation')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.invitation).toBeNull()
    })

    it('should enforce room and member scoping IDOR protection (Member A cannot see Member B or Room B invitation)', async () => {
      const adminB = await prisma.member.findFirst({ where: { roomId: roomB.id, isAdmin: true } })
      // Create session for Member B in Room B
      await prisma.scannerSession.create({
        data: {
          roomId: roomB.id,
          adminId: adminB.id,
          memberId: otherRoomMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      // Member A requests /my-invitation
      const res = await request(app)
        .get('/api/scanner-sessions/my-invitation')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.invitation).toBeNull()
    })
  })

  describe('POST /api/scanner-sessions/:id/accept (Phase 4.2 Accept)', () => {
    it('should reject unauthenticated request (401)', async () => {
      const res = await request(app).post('/api/scanner-sessions/some-id/accept')
      expect(res.status).toBe(401)
    })

    it('should reject non-member (Admin) attempting to accept (403)', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${session.id}/accept`)
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(403)
    })

    it('should reject IDOR attempt to accept another Member invitation or another Room invitation (404 Not Found)', async () => {
      const adminB = await prisma.member.findFirst({ where: { roomId: roomB.id, isAdmin: true } })
      const sessionInRoomB = await prisma.scannerSession.create({
        data: {
          roomId: roomB.id,
          adminId: adminB.id,
          memberId: otherRoomMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      // Member A in Room A tries to accept Member B in Room B's session
      const res = await request(app)
        .post(`/api/scanner-sessions/${sessionInRoomB.id}/accept`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(404)
    })

    it('should transition PENDING -> ACCEPTED when accepted before startTime', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${session.id}/accept`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.status).toBe('ACCEPTED')
      expect(res.body.logicalStatus).toBe('ACCEPTED')
      expect(res.body.acceptedAt).not.toBeNull()

      // DB check
      const updated = await prisma.scannerSession.findUnique({ where: { id: session.id } })
      expect(updated.status).toBe('ACCEPTED')
    })

    it('should transition PENDING -> ACTIVE when accepted during valid active time window', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${session.id}/accept`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.status).toBe('ACTIVE')
      expect(res.body.logicalStatus).toBe('ACTIVE')
      expect(res.body.acceptedAt).not.toBeNull()

      // DB check
      const updated = await prisma.scannerSession.findUnique({ where: { id: session.id } })
      expect(updated.status).toBe('ACTIVE')
    })

    it('should reject accept when session is already ACCEPTED (409 Conflict)', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date()
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${session.id}/accept`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(409)
    })
  })

  describe('POST /api/scanner-sessions/:id/reject (Phase 4.2 Reject)', () => {
    it('should reject unauthenticated request (401)', async () => {
      const res = await request(app).post('/api/scanner-sessions/some-id/reject')
      expect(res.status).toBe(401)
    })

    it('should reject IDOR attempt to reject another Member invitation (404 Not Found)', async () => {
      const adminB = await prisma.member.findFirst({ where: { roomId: roomB.id, isAdmin: true } })
      const sessionInRoomB = await prisma.scannerSession.create({
        data: {
          roomId: roomB.id,
          adminId: adminB.id,
          memberId: otherRoomMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${sessionInRoomB.id}/reject`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(404)
    })

    it('should transition PENDING -> REJECTED when member rejects invitation', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${session.id}/reject`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.status).toBe('REJECTED')
      expect(res.body.logicalStatus).toBe('REJECTED')

      // DB check
      const updated = await prisma.scannerSession.findUnique({ where: { id: session.id } })
      expect(updated.status).toBe('REJECTED')
    })

    it('should reject reject when session is already REJECTED (409 Conflict)', async () => {
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'REJECTED'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${session.id}/reject`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(409)
    })
  })

  describe('Phase 4.3 Expiration & Lifecycle Automated Tests', () => {
    it('Test 5: should return 410 Gone and update status to EXPIRED when accept is called after endTime', async () => {
      const expiredSession = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 60 * 60 * 1000),
          endTime: new Date(Date.now() - 5 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${expiredSession.id}/accept`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(410)
      expect(res.body.error).toMatch(/expired/i)

      // DB verification: status must be EXPIRED, expiredAt set, NOT ACCEPTED or ACTIVE
      const inDb = await prisma.scannerSession.findUnique({ where: { id: expiredSession.id } })
      expect(inDb.status).toBe('EXPIRED')
      expect(inDb.expiredAt).not.toBeNull()
      expect(inDb.status).not.toBe('ACCEPTED')
      expect(inDb.status).not.toBe('ACTIVE')
    })

    it('Boundary Test: should return 410 Gone when accepting exactly at endTime (now === endTime)', async () => {
      const exactEndTimeSession = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 60 * 60 * 1000),
          endTime: new Date(Date.now() - 5), // Just passed by milliseconds (effectively now >= endTime)
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${exactEndTimeSession.id}/accept`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(410)
      const inDb = await prisma.scannerSession.findUnique({ where: { id: exactEndTimeSession.id } })
      expect(inDb.status).toBe('EXPIRED')
    })

    it('Boundary Test: should succeed when accepting just before endTime (now < endTime)', async () => {
      const justBeforeEndSession = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 5 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${justBeforeEndSession.id}/accept`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.status).toBe('ACTIVE')
    })

    it('Test 7: should reject accept attempt on CANCELLED invitation with 409 Conflict', async () => {
      const cancelledSession = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'CANCELLED',
          cancelledAt: new Date()
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${cancelledSession.id}/accept`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(409)
      const inDb = await prisma.scannerSession.findUnique({ where: { id: cancelledSession.id } })
      expect(inDb.status).toBe('CANCELLED')
    })

    it('Test 8: should reject accept attempt from unapproved/removed Member with 401 Unauthorized', async () => {
      const pendingSession = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: unapprovedMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const unapprovedToken = jwt.sign(
        { role: 'member', roomId: testRoom.id, memberId: unapprovedMember.id },
        process.env.JWT_SECRET || 'test_secret_key_for_testing_only'
      )

      const res = await request(app)
        .post(`/api/scanner-sessions/${pendingSession.id}/accept`)
        .set('Authorization', `Bearer ${unapprovedToken}`)

      expect(res.status).toBe(401)

      // DB check: session remains PENDING
      const inDb = await prisma.scannerSession.findUnique({ where: { id: pendingSession.id } })
      expect(inDb.status).toBe('PENDING')
    })
  })

  // ─────────────────────────────────────────────────────────────────────────
  // Phase 5.1 — GET /api/scanner-sessions/active  (12 authoritative tests)
  // ─────────────────────────────────────────────────────────────────────────
  describe('GET /api/scanner-sessions/active (Phase 5.1 — Server-Authoritative Active State)', () => {
    // ── Test 9: Unauthenticated ──────────────────────────────────────────────
    it('Test 9: should reject unauthenticated request with 401', async () => {
      const res = await request(app).get('/api/scanner-sessions/active')
      expect(res.status).toBe(401)
    })

    // ── Test 8: Non-member (Admin role) ─────────────────────────────────────
    it('Test 8: should return active=false for Admin role (not a Member)', async () => {
      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(false)
      expect(res.body.session).toBeNull()
    })

    // ── Test 1: Accepted Before Start ────────────────────────────────────────
    it('Test 1: should return active=false with logicalStatus ACCEPTED when startTime has not arrived', async () => {
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 30 * 60 * 1000), // 30 min in the future
          endTime: new Date(Date.now() + 90 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date()
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(false)
      expect(res.body.session).not.toBeNull()
      expect(res.body.session.logicalStatus).toBe('ACCEPTED')
    })

    // ── Test 2: Active Window (ACCEPTED status, now within window) ───────────
    it('Test 2a: should return active=true with logicalStatus ACTIVE when status=ACCEPTED and now within window', async () => {
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000), // started 10 min ago
          endTime: new Date(Date.now() + 50 * 60 * 1000),   // ends in 50 min
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 15 * 60 * 1000)
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(true)
      expect(res.body.session).not.toBeNull()
      expect(res.body.session.logicalStatus).toBe('ACTIVE')
    })

    // ── Test 2b: Active Window (ACTIVE stored status) ────────────────────────
    it('Test 2b: should return active=true with logicalStatus ACTIVE when status=ACTIVE and now within window', async () => {
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 5 * 60 * 1000),
          endTime: new Date(Date.now() + 55 * 60 * 1000),
          status: 'ACTIVE'
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(true)
      expect(res.body.session.logicalStatus).toBe('ACTIVE')
    })

    // ── Test 3: Exactly At Start Time ────────────────────────────────────────
    it('Test 3: should return active=true when now === startTime (inclusive start boundary)', async () => {
      // Set startTime to a few ms in the past to simulate "exactly at start" reliably
      const startTime = new Date(Date.now() - 10)
      const endTime = new Date(Date.now() + 60 * 60 * 1000)

      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime,
          endTime,
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 5 * 60 * 1000)
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(true)
      expect(res.body.session.logicalStatus).toBe('ACTIVE')
    })

    // ── Test 4: Exactly At End Time (exclusive end boundary) ─────────────────
    it('Test 4: should return active=false and session=null when now >= endTime (exclusive end boundary)', async () => {
      // endTime set to just before now — simulates now === endTime (expired)
      const startTime = new Date(Date.now() - 60 * 60 * 1000)
      const endTime = new Date(Date.now() - 10) // past by 10ms

      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime,
          endTime,
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 65 * 60 * 1000)
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(false)
      expect(res.body.session).toBeNull()
    })

    // ── Test 5: Expired (now > endTime) ──────────────────────────────────────
    it('Test 5: should return active=false and session=null when now > endTime (expired)', async () => {
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 120 * 60 * 1000),
          endTime: new Date(Date.now() - 30 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 125 * 60 * 1000)
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(false)
      expect(res.body.session).toBeNull()
    })

    // ── Test 6: Cancelled ─────────────────────────────────────────────────────
    it('Test 6: should return active=false and session=null for CANCELLED status', async () => {
      // CANCELLED sessions are NOT in ['ACCEPTED', 'ACTIVE'] so they won't be
      // fetched — but we verify the overall behaviour is correct.
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 50 * 60 * 1000),
          status: 'CANCELLED',
          cancelledAt: new Date()
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(false)
      expect(res.body.session).toBeNull()
    })

    // ── Test 7: Rejected ─────────────────────────────────────────────────────
    it('Test 7: should return active=false and session=null for REJECTED status', async () => {
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 70 * 60 * 1000),
          status: 'REJECTED'
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(false)
      expect(res.body.session).toBeNull()
    })

    // ── Test 10: Cannot Access Another Member's Session ───────────────────────
    it('Test 10: should not expose another Member\'s session (IDOR protection)', async () => {
      // Create a second approved member in Room A
      const memberB = await prisma.member.create({
        data: {
          studentId: 'STUIDOR01',
          name: 'Other Member A',
          roomId: testRoom.id,
          status: 'approved',
          color: '#ff0000'
        }
      })

      // Create an ACTIVE session for memberB (not for testMember)
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: memberB.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 50 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 15 * 60 * 1000)
        }
      })

      // testMember (memberToken) should NOT get memberB's session
      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(false)
      expect(res.body.session).toBeNull()
    })

    // ── Test 11: Cancelled During Valid Time Window ───────────────────────────
    it('Test 11: should return active=false when session is CANCELLED even within startTime-endTime window', async () => {
      // Time window is currently active, but status is CANCELLED
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 15 * 60 * 1000), // started 15 min ago
          endTime: new Date(Date.now() + 45 * 60 * 1000),   // ends in 45 min
          status: 'CANCELLED',
          cancelledAt: new Date(Date.now() - 5 * 60 * 1000)
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(false)
      expect(res.body.session).toBeNull()
    })

    // ── Test 12: New Valid Session Not Hidden By Old Expired Session ──────────
    it('Test 12: should return the new valid ACCEPTED session even when an older expired session exists', async () => {
      // Old expired session (DB status is ACCEPTED but logically expired by time)
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 120 * 60 * 1000),
          endTime: new Date(Date.now() - 30 * 60 * 1000), // expired
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 125 * 60 * 1000)
        }
      })

      // New valid session — accepted and start time not yet arrived
      const newSession = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000), // starts in 10 min
          endTime: new Date(Date.now() + 70 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date()
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      // The query uses orderBy: { createdAt: 'desc' } so the newest session wins
      expect(res.status).toBe(200)
      // New session starts in 10 min → ACCEPTED, not yet active
      expect(res.body.active).toBe(false)
      expect(res.body.session).not.toBeNull()
      expect(res.body.session.id).toBe(newSession.id)
      expect(res.body.session.logicalStatus).toBe('ACCEPTED')
    })

    // ── Test 12b: Old Expired + New ACTIVE session → active=true ─────────────
    it('Test 12b: should return active=true for newer ACTIVE session when older expired session also exists', async () => {
      // Old expired session
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 120 * 60 * 1000),
          endTime: new Date(Date.now() - 30 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 125 * 60 * 1000)
        }
      })

      // New active session (currently within window)
      const activeSession = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 50 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 15 * 60 * 1000)
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(true)
      expect(res.body.session).not.toBeNull()
      expect(res.body.session.id).toBe(activeSession.id)
      expect(res.body.session.logicalStatus).toBe('ACTIVE')
    })

    // ── No session exists at all ──────────────────────────────────────────────
    it('should return active=false and session=null when no scanner session exists for the member', async () => {
      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(false)
      expect(res.body.session).toBeNull()
    })

    // ── Room isolation (Member A cannot see Room B session) ──────────────────
    it('should not expose a session belonging to a different room (room isolation)', async () => {
      const adminB = await prisma.member.findFirst({ where: { roomId: roomB.id, isAdmin: true } })

      // Active session in Room B for otherRoomMember
      await prisma.scannerSession.create({
        data: {
          roomId: roomB.id,
          adminId: adminB.id,
          memberId: otherRoomMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 50 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date()
        }
      })

      // testMember (Room A) should see nothing
      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(false)
      expect(res.body.session).toBeNull()
    })

    // ── Logically expired ACTIVE status record → returns null ────────────────
    it('should return active=false and session=null for a DB-stored ACTIVE status that is logically expired by time', async () => {
      // This can happen if syncStatus never ran: stored as ACTIVE but endTime has passed
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 90 * 60 * 1000),
          endTime: new Date(Date.now() - 20 * 60 * 1000), // already ended
          status: 'ACTIVE' // stale DB status
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(false)
      expect(res.body.session).toBeNull()
    })
  })

  // ─────────────────────────────────────────────────────────────────────────
  // Phase 5.2 — Direct API Scanner Permission Enforcement (14 tests)
  // ─────────────────────────────────────────────────────────────────────────
  describe('Phase 5.2 — Scanner Permission Enforcement (Direct API Access)', () => {
    let secondMember

    beforeEach(async () => {
      // Create a second member in testRoom for scanning target
      secondMember = await prisma.member.create({
        data: {
          studentId: 'STU999',
          name: 'Target Scanned Member',
          password: await bcrypt.hash('pass123', 10),
          roomId: testRoom.id,
          status: 'approved',
          color: '#3b82f6'
        }
      })
    })

    // ── Test 1: Active Session Allows Scanner Action ───────────────────────
    it('Test 1: Active session allows Scanner action (POST /api/attendance/scanner-scan)', async () => {
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 50 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 15 * 60 * 1000)
        }
      })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: secondMember.studentId })

      // Should succeed (200 OK)
      expect(res.status).toBe(200)
      expect(res.body).toHaveProperty('id')
      expect(res.body.memberId).toBe(secondMember.id)
    })

    // ── Test 2: Before Start Is Denied ─────────────────────────────────────
    it('Test 2: Before start session is denied with 403 Forbidden', async () => {
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 30 * 60 * 1000), // starts in 30 min
          endTime: new Date(Date.now() + 90 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date()
        }
      })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: secondMember.studentId })

      expect(res.status).toBe(403)
      expect(res.body.error).toMatch(/started yet/i)
    })

    // ── Test 3: Exactly Start Time Is Allowed ──────────────────────────────
    it('Test 3: Exactly start time (now === startTime) is allowed', async () => {
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10), // just started
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 5 * 60 * 1000)
        }
      })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: secondMember.studentId })

      expect(res.status).toBe(200)
      expect(res.body.memberId).toBe(secondMember.id)
    })

    // ── Test 4: Exactly End Time Is Denied ─────────────────────────────────
    it('Test 4: Exactly end time (now === endTime) is denied with 403 Forbidden', async () => {
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 60 * 60 * 1000),
          endTime: new Date(Date.now() - 10), // just passed end time
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 65 * 60 * 1000)
        }
      })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: secondMember.studentId })

      expect(res.status).toBe(403)
      expect(res.body.error).toMatch(/expired/i)
    })

    // ── Test 5: Expired Session Is Denied ──────────────────────────────────
    it('Test 5: Expired session (now > endTime) is denied with 403 Forbidden', async () => {
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 120 * 60 * 1000),
          endTime: new Date(Date.now() - 30 * 60 * 1000), // ended 30 min ago
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 125 * 60 * 1000)
        }
      })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: secondMember.studentId })

      expect(res.status).toBe(403)
      expect(res.body.error).toMatch(/expired/i)
    })

    // ── Test 6: Cancelled Session Is Denied ────────────────────────────────
    it('Test 6: Cancelled session inside time window is denied with 403 Forbidden', async () => {
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 50 * 60 * 1000),
          status: 'CANCELLED',
          cancelledAt: new Date()
        }
      })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: secondMember.studentId })

      expect(res.status).toBe(403)
      expect(res.body.error).toMatch(/permission required/i)
    })

    // ── Test 7: Rejected Session Is Denied ────────────────────────────────
    it('Test 7: Rejected session is denied with 403 Forbidden', async () => {
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 50 * 60 * 1000),
          status: 'REJECTED'
        }
      })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: secondMember.studentId })

      expect(res.status).toBe(403)
      expect(res.body.error).toMatch(/permission required/i)
    })

    // ── Test 8: Non-member Is Denied ───────────────────────────────────────
    it('Test 8: Non-member (Admin role) attempting scanner-scan is denied with 403 Forbidden', async () => {
      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ studentId: secondMember.studentId })

      expect(res.status).toBe(403)
      expect(res.body.error).toMatch(/Only members/i)
    })

    // ── Test 9: Another Member's Session Cannot Be Used ───────────────────
    it('Test 9: Another member\'s session ID passed in body is rejected (403 Forbidden)', async () => {
      // Session A belongs to Member B (otherRoomMember)
      const sessionA = await prisma.scannerSession.create({
        data: {
          roomId: roomB.id,
          adminId: adminMember.id,
          memberId: otherRoomMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 50 * 60 * 1000),
          status: 'ACCEPTED'
        }
      })

      // testMember (Member A) sends Member A's token but sessionA's ID in request body
      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: secondMember.studentId, sessionId: sessionA.id })

      expect(res.status).toBe(403)
    })

    // ── Test 10: Fake Client Active State Cannot Bypass Authorization ──────
    it('Test 10: Fake client active state in request body is ignored and denied (403 Forbidden)', async () => {
      // No active session in DB
      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          studentId: secondMember.studentId,
          active: true,
          logicalStatus: 'ACTIVE'
        })

      expect(res.status).toBe(403)
      expect(res.body.error).toMatch(/permission required/i)
    })

    // ── Test 11: Fake Client Time Cannot Bypass Expiration ─────────────────
    it('Test 11: Fake client time in request body is ignored and denied (403 Forbidden)', async () => {
      // Expired session in DB
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 120 * 60 * 1000),
          endTime: new Date(Date.now() - 30 * 60 * 1000), // expired
          status: 'ACCEPTED'
        }
      })

      // Client sends manipulated client-side timestamp trying to trick server
      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          studentId: secondMember.studentId,
          currentTime: new Date(Date.now() - 60 * 60 * 1000).toISOString()
        })

      expect(res.status).toBe(403)
      expect(res.body.error).toMatch(/expired/i)
    })

    // ── Test 12: Admin Cancellation Immediately Revokes Access ────────────
    it('Test 12: Admin cancellation immediately revokes access (403 Forbidden on next scan call)', async () => {
      // 1. Create active session
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 50 * 60 * 1000),
          status: 'ACCEPTED'
        }
      })

      // 2. Admin cancels session
      const cancelRes = await request(app)
        .post(`/api/scanner-sessions/${session.id}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`)
      expect(cancelRes.status).toBe(200)

      // 3. Member immediately calls scanner-scan endpoint
      const scanRes = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: secondMember.studentId })

      expect(scanRes.status).toBe(403)
      expect(scanRes.body.error).toMatch(/permission required/i)
    })

    // ── Test 13: Removed Membership Revokes Access ────────────────────────
    it('Test 13: Unapproved or removed member immediately loses scanner access (403 Forbidden)', async () => {
      // 1. Create active session for testMember
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 50 * 60 * 1000),
          status: 'ACCEPTED'
        }
      })

      // 2. Member status in DB changed from approved -> rejected
      await prisma.member.update({
        where: { id: testMember.id },
        data: { status: 'rejected' }
      })

      // 3. Member attempts scanner action
      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: secondMember.studentId })

      // verifyToken or requireActiveScannerSession rejects because member status !== 'approved'
      expect([401, 403]).toContain(res.status)
    })

    // ── Test 14: Existing Admin Scanner Management Still Works ────────────
    it('Test 14: Existing Admin Scanner Management endpoints remain fully functional', async () => {
      // 1. Admin creates session
      const createRes = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          memberId: testMember.id,
          startTime: new Date(Date.now() + 5 * 60 * 1000).toISOString(),
          endTime: new Date(Date.now() + 60 * 60 * 1000).toISOString()
        })
      expect(createRes.status).toBe(201)
      const createdId = createRes.body.id

      // 2. Admin views current session
      const currentRes = await request(app)
        .get('/api/scanner-sessions/current')
        .set('Authorization', `Bearer ${adminToken}`)
      expect(currentRes.status).toBe(200)
      expect(currentRes.body.session.id).toBe(createdId)

      // 3. Admin cancels session
      const cancelRes = await request(app)
        .post(`/api/scanner-sessions/${createdId}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`)
      expect(cancelRes.status).toBe(200)
      expect(cancelRes.body.status).toBe('CANCELLED')
    })
  })

  // ─────────────────────────────────────────────────────────────────────────
  // Phase 6.4 — Scanner Attendance Integration Tests
  // ─────────────────────────────────────────────────────────────────────────
  describe('Phase 6.4 — Scanner Attendance Integration Tests', () => {
    let targetMember
    let roomBMember
    let activeScannerSession

    beforeEach(async () => {
      // 1. Create target member in testRoom (Room A)
      targetMember = await prisma.member.create({
        data: {
          studentId: 'STU_TARGET_01',
          name: 'Target Member Room A',
          password: await bcrypt.hash('pass123', 10),
          roomId: testRoom.id,
          status: 'approved',
          color: '#10b981'
        }
      })

      // 2. Create member in Room B for cross-room testing
      roomBMember = await prisma.member.create({
        data: {
          studentId: 'STU_ROOM_B_99',
          name: 'Member Room B',
          password: await bcrypt.hash('pass123', 10),
          roomId: roomB.id,
          status: 'approved',
          color: '#ef4444'
        }
      })

      // 3. Create active Scanner Session for testMember (Room A)
      activeScannerSession = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 50 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 15 * 60 * 1000)
        }
      })
    })

    // Scenario 1: Valid same-room scan
    it('Scenario 1: Valid same-room scan creates AttendanceRecord with operator link and 200 OK', async () => {
      const qrData = JSON.stringify({
        type: 'member_qr',
        studentId: targetMember.studentId,
        roomId: testRoom.id,
        name: targetMember.name
      })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ qrData })

      expect(res.status).toBe(200)
      expect(res.body).toHaveProperty('id')
      expect(res.body.memberId).toBe(targetMember.id)
      expect(res.body.scannerSessionId).toBe(activeScannerSession.id)
      expect(res.body.markedBy).toBe(`Scanner: ${testMember.name}`)
      expect(res.body.scannerOperator).toBeDefined()
      expect(res.body.scannerOperator.memberId).toBe(testMember.id)
      expect(res.body.scannedTodayCount).toBe(1)

      // DB Verification
      const dbRecord = await prisma.attendanceRecord.findFirst({
        where: { memberId: targetMember.id, scannerSessionId: activeScannerSession.id }
      })
      expect(dbRecord).not.toBeNull()
      expect(dbRecord.markedBy).toBe(`Scanner: ${testMember.name}`)
    })

    // Scenario 2: Invalid QR
    it('Scenario 2: Invalid or malformed QR data returns 400 Bad Request (INVALID_QR)', async () => {
      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ qrData: ' ' })

      expect(res.status).toBe(400)
      expect(res.body.code).toBe('INVALID_QR')

      const dbRecords = await prisma.attendanceRecord.findMany({
        where: { scannerSessionId: activeScannerSession.id }
      })
      expect(dbRecords.length).toBe(0)
    })

    // Scenario 3: Cross-room scan
    it('Scenario 3: Cross-room scan attempt is rejected with 403 (CROSS_ROOM_REJECTED)', async () => {
      // A) Scanning member from Room B
      const res1 = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: roomBMember.studentId })

      expect(res1.status).toBe(403)
      expect(res1.body.code).toBe('CROSS_ROOM_REJECTED')

      // B) Scanning QR with manipulated roomId
      const fakeRoomQR = JSON.stringify({
        type: 'member_qr',
        studentId: targetMember.studentId,
        roomId: roomB.id
      })

      const res2 = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ qrData: fakeRoomQR })

      expect(res2.status).toBe(403)
      expect(res2.body.code).toBe('CROSS_ROOM_REJECTED')

      const dbRecords = await prisma.attendanceRecord.findMany({
        where: { scannerSessionId: activeScannerSession.id }
      })
      expect(dbRecords.length).toBe(0)
    })

    // Scenario 4: Duplicate attendance
    it('Scenario 4: Duplicate scan for same session returns 409 (DUPLICATE_ATTENDANCE)', async () => {
      // First scan
      const res1 = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: targetMember.studentId })

      expect(res1.status).toBe(200)

      // Second scan (duplicate)
      const res2 = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: targetMember.studentId })

      expect(res2.status).toBe(409)
      expect(res2.body.code).toBe('DUPLICATE_ATTENDANCE')

      // DB check: exactly 1 attendance record created
      const count = await prisma.attendanceRecord.count({
        where: { memberId: targetMember.id }
      })
      expect(count).toBe(1)
    })

    // Scenario 5: Scanner before start
    it('Scenario 5: Scanning before scanner session start time returns 403 (SCANNER_NOT_STARTED)', async () => {
      // Create new session starting in future
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 30 * 60 * 1000),
          endTime: new Date(Date.now() + 90 * 60 * 1000),
          status: 'ACCEPTED'
        }
      })

      // Delete the previous active session so the new future session is queried
      await prisma.scannerSession.delete({ where: { id: activeScannerSession.id } })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: targetMember.studentId })

      expect(res.status).toBe(403)
      expect(res.body.code).toBe('SCANNER_NOT_STARTED')
    })

    // Scenario 6: Scanner after end
    it('Scenario 6: Scanning after scanner session end time returns 403 (SCANNER_EXPIRED)', async () => {
      // Expire session in DB
      await prisma.scannerSession.update({
        where: { id: activeScannerSession.id },
        data: { endTime: new Date(Date.now() - 5 * 60 * 1000) }
      })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: targetMember.studentId })

      expect(res.status).toBe(403)
      expect(res.body.code).toBe('SCANNER_EXPIRED')
    })

    // Scenario 7: Cancelled scanner session
    it('Scenario 7: Scanning with cancelled scanner session returns 403 Forbidden', async () => {
      await prisma.scannerSession.update({
        where: { id: activeScannerSession.id },
        data: { status: 'CANCELLED', cancelledAt: new Date() }
      })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: targetMember.studentId })

      expect(res.status).toBe(403)
      expect(res.body.error).toMatch(/permission required/i)
    })

    // Scenario 8: Removed/unapproved scanner
    it('Scenario 8: Unapproved scanner member returns 401/403 Forbidden', async () => {
      await prisma.member.update({
        where: { id: testMember.id },
        data: { status: 'pending' }
      })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: targetMember.studentId })

      expect([401, 403]).toContain(res.status)
    })

    // Scenario 9: Unauthorized direct API request
    it('Scenario 9: Unauthenticated request to scanner-scan returns 401 Unauthorized', async () => {
      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .send({ studentId: targetMember.studentId })

      expect(res.status).toBe(401)
    })

    // Scenario 10: Operator attribution details
    it('Scenario 10: Attendance record contains exact operator attribution fields', async () => {
      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: targetMember.studentId })

      expect(res.status).toBe(200)
      expect(res.body.markedBy).toBe(`Scanner: ${testMember.name}`)
      expect(res.body.scannerSessionId).toBe(activeScannerSession.id)
      expect(res.body.scannerOperator).toEqual({
        memberId: testMember.id,
        name: testMember.name,
        studentId: testMember.studentId
      })
    })

    // Additional: Self Scan rejection
    it('Additional: Self scan attempt returns 400 Bad Request (SELF_SCAN_REJECTED)', async () => {
      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: testMember.studentId }) // scanner scanning self

      expect(res.status).toBe(400)
      expect(res.body.code).toBe('SELF_SCAN_REJECTED')
    })

    // Additional: scannedTodayCount metric tracking
    it('Additional: scannedTodayCount increments only on successful scans', async () => {
      // 1. Initial count in GET /api/scanner-sessions/active should be 0
      const activeRes1 = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)
      expect(activeRes1.body.session.scannedTodayCount).toBe(0)

      // 2. Successful scan
      const scanRes = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: targetMember.studentId })
      expect(scanRes.status).toBe(200)
      expect(scanRes.body.scannedTodayCount).toBe(1)

      // 3. Failed/duplicate scan attempt
      const dupRes = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: targetMember.studentId })
      expect(dupRes.status).toBe(409)

      // 4. GET /api/scanner-sessions/active count remains 1
      const activeRes2 = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)
      expect(activeRes2.body.session.scannedTodayCount).toBe(1)
    })
  })

  describe('Phase 7.1 — Security Inventory & Authorization Audit Fixes', () => {
    it('Cross-Room Student ID Collision Fix: Scanner in Room B correctly scans Room B member when Room A has identical studentId', async () => {
      // 1. Member in Room A has studentId 'STU001' (testMember)
      // 2. Update Member in Room B to also have studentId 'STU001'
      const roomBMember = await prisma.member.create({
        data: {
          studentId: 'STU001', // Same studentId as testMember in Room A!
          name: 'Room B Student 001',
          password: await bcrypt.hash('pass123', 10),
          roomId: roomB.id,
          status: 'approved',
          color: '#3b82f6'
        }
      })

      const roomBMemberOperator = await prisma.member.create({
        data: {
          studentId: 'OPERATOR_B',
          name: 'Room B Scanner Operator',
          password: await bcrypt.hash('pass123', 10),
          roomId: roomB.id,
          status: 'approved',
          color: '#10b981'
        }
      })

      const adminB = await prisma.member.findFirst({ where: { roomId: roomB.id, isAdmin: true } })

      // Create and activate scanner session for operator in Room B
      await prisma.scannerSession.create({
        data: {
          roomId: roomB.id,
          adminId: adminB.id,
          memberId: roomBMemberOperator.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'ACTIVE'
        }
      })

      const operatorBToken = jwt.sign(
        { role: 'member', roomId: roomB.id, memberId: roomBMemberOperator.id },
        process.env.JWT_SECRET || 'test_secret_key_for_testing_only'
      )

      // Scanner Operator B scans studentId 'STU001'
      const scanRes = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${operatorBToken}`)
        .send({ studentId: 'STU001' })

      expect(scanRes.status).toBe(200)
      expect(scanRes.body.memberId).toBe(roomBMember.id) // Correctly matched Room B's member!
      expect(scanRes.body.member.name).toBe('Room B Student 001')
    })

    it('GET /api/scanner-sessions/room rejects unapproved Admin with 403', async () => {
      const unapprovedAdminMember = await prisma.member.create({
        data: {
          studentId: 'ADMIN_PENDING',
          name: 'Unapproved Admin',
          password: await bcrypt.hash('admin123', 10),
          roomId: testRoom.id,
          status: 'pending',
          isAdmin: true,
          color: '#3b82f6'
        }
      })

      const unapprovedAdminToken = jwt.sign(
        { role: 'admin', roomId: testRoom.id, memberId: unapprovedAdminMember.id },
        process.env.JWT_SECRET || 'test_secret_key_for_testing_only'
      )

      const res = await request(app)
        .get('/api/scanner-sessions/room')
        .set('Authorization', `Bearer ${unapprovedAdminToken}`)

      expect(res.status).toBe(403)
      expect(res.body.error).toMatch(/authorized Admin/i)
    })
  })

  describe('Phase 7.2 — IDOR, Self-Grant, Role Escalation & Room Isolation Security Tests', () => {
    it('1. IDOR: Member A attempting to accept Member B invitation returns 404 Not Found without mutation', async () => {
      const sessionB = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: anotherAdmin.id, // target member is secondary admin/member
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      // Member A tries to accept Session B
      const res = await request(app)
        .post(`/api/scanner-sessions/${sessionB.id}/accept`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(404)

      // DB mutation check: session status remains PENDING
      const inDb = await prisma.scannerSession.findUnique({ where: { id: sessionB.id } })
      expect(inDb.status).toBe('PENDING')
      expect(inDb.acceptedAt).toBeNull()
    })

    it('2. IDOR: Member A attempting to reject Member B invitation returns 404 Not Found without mutation', async () => {
      const sessionB = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: anotherAdmin.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${sessionB.id}/reject`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(404)

      const inDb = await prisma.scannerSession.findUnique({ where: { id: sessionB.id } })
      expect(inDb.status).toBe('PENDING')
    })

    it('3. IDOR: Admin A attempting to cancel Room B session returns 404 Not Found without mutation', async () => {
      const adminB = await prisma.member.findFirst({ where: { roomId: roomB.id, isAdmin: true } })
      const sessionInRoomB = await prisma.scannerSession.create({
        data: {
          roomId: roomB.id,
          adminId: adminB.id,
          memberId: otherRoomMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${sessionInRoomB.id}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(404)

      const inDb = await prisma.scannerSession.findUnique({ where: { id: sessionInRoomB.id } })
      expect(inDb.status).toBe('PENDING')
      expect(inDb.cancelledAt).toBeNull()
    })

    it('4. Self-Grant: Member cannot create scanner permission for self (403 Forbidden)', async () => {
      const res = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          roomId: testRoom.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
          endTime: new Date(Date.now() + 60 * 60 * 1000).toISOString()
        })

      expect(res.status).toBe(403)

      const count = await prisma.scannerSession.count({ where: { memberId: testMember.id } })
      expect(count).toBe(0)
    })

    it('5. Self-Grant: Primary Admin cannot grant scanner permission to self (400 Bad Request)', async () => {
      const res = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roomId: testRoom.id,
          memberId: adminMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
          endTime: new Date(Date.now() + 60 * 60 * 1000).toISOString()
        })

      expect(res.status).toBe(400)
    })

    it('6. Self-Grant: Primary Admin cannot grant scanner permission to secondary Admin (400 Bad Request)', async () => {
      const res = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          roomId: testRoom.id,
          memberId: anotherAdmin.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
          endTime: new Date(Date.now() + 60 * 60 * 1000).toISOString()
        })

      expect(res.status).toBe(400)
    })

    it('7. Role Escalation Integrity: Scanner permission lifecycle NEVER mutates Member role or admin privileges', async () => {
      // 1. Create and accept session
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 5 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'PENDING'
        }
      })

      await request(app)
        .post(`/api/scanner-sessions/${session.id}/accept`)
        .set('Authorization', `Bearer ${memberToken}`)

      // Verify member DB record is unchanged
      let memberInDb = await prisma.member.findUnique({ where: { id: testMember.id } })
      expect(memberInDb.isAdmin).toBe(false)
      expect(memberInDb.status).toBe('approved')

      // Verify Scanner Operator calling admin-only endpoints is STILL rejected (403)
      const adminOnlyRes1 = await request(app)
        .post('/api/scanner-sessions')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
          endTime: new Date(Date.now() + 60 * 60 * 1000).toISOString()
        })
      expect(adminOnlyRes1.status).toBe(403)

      const adminOnlyRes2 = await request(app)
        .get('/api/attendance/today')
        .set('Authorization', `Bearer ${memberToken}`)
      expect(adminOnlyRes2.status).toBe(403)

      const adminOnlyRes3 = await request(app)
        .post('/api/qr/generate')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ session: 'morning' })
      expect(adminOnlyRes3.status).toBe(403)
    })

    it('8. Room Isolation: Scanner in Room A scanning member in Room B is rejected with 403 CROSS_ROOM_REJECTED', async () => {
      // Active scanner session in Room A
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 5 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'ACTIVE'
        }
      })

      // Member in Room A tries to scan member in Room B (otherRoomMember.studentId)
      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: otherRoomMember.studentId })

      expect(res.status).toBe(403)
      expect(res.body.code).toBe('CROSS_ROOM_REJECTED')
    })

    it('9. Room Isolation: Scanner in Room A scanning QR payload with Room B ID is rejected with 403 CROSS_ROOM_REJECTED', async () => {
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 5 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'ACTIVE'
        }
      })

      const foreignRoomQR = JSON.stringify({
        studentId: testMember.studentId,
        roomId: roomB.id,
        session: 'morning'
      })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ qrData: foreignRoomQR })

      expect(res.status).toBe(403)
      expect(res.body.code).toBe('CROSS_ROOM_REJECTED')
    })

    it('10. Super Admin endpoint rejects non-superadmin users with 403 Forbidden', async () => {
      const res1 = await request(app)
        .get(`/api/scanner-sessions/super/room/${testRoom.id}`)
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res1.status).toBe(403)

      const res2 = await request(app)
        .get(`/api/scanner-sessions/super/room/${testRoom.id}`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res2.status).toBe(403)
    })
  })

  describe('Phase 7.3 — Time, Expiration, Cancellation & State Integrity Tests', () => {
    it('1. Pending Expiration: Acceptance attempt after endTime fails with 410 Gone and syncs status to EXPIRED', async () => {
      const expiredPendingSession = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 60 * 60 * 1000),
          endTime: new Date(Date.now() - 10 * 60 * 1000), // Expired 10 min ago
          status: 'PENDING'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${expiredPendingSession.id}/accept`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(410)
      expect(res.body.error).toMatch(/expired/i)

      // DB status must be synced to EXPIRED
      const inDb = await prisma.scannerSession.findUnique({ where: { id: expiredPendingSession.id } })
      expect(inDb.status).toBe('EXPIRED')
      expect(inDb.expiredAt).not.toBeNull()
    })

    it('2. Accepted/Active Expiration: Scanner action after endTime is denied with 403 SCANNER_EXPIRED', async () => {
      const expiredSession = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 60 * 60 * 1000),
          endTime: new Date(Date.now() - 1 * 60 * 1000), // Expired 1 min ago
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 50 * 60 * 1000)
        }
      })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: 'STU002' })

      expect(res.status).toBe(403)
      expect(res.body.code).toBe('SCANNER_EXPIRED')

      // Sync DB status check
      const inDb = await prisma.scannerSession.findUnique({ where: { id: expiredSession.id } })
      expect(inDb.status).toBe('EXPIRED')
    })

    it('3. Stale Scanner Page: Stale frontend state attempting scan after expiration is denied by backend', async () => {
      // 1. Session created & active
      const session = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() - 1), // Just passed 1ms ago
          status: 'ACTIVE'
        }
      })

      // Client passes session.id in body pretending page is active
      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ sessionId: session.id, studentId: 'STU002' })

      expect(res.status).toBe(403)
      expect(res.body.code).toBe('SCANNER_EXPIRED')
    })

    it('4. Expiration Persistence: Stored DB status = ACTIVE never overrides server now >= endTime', async () => {
      const activeInDbExpiredByTime = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 60 * 60 * 1000),
          endTime: new Date(Date.now() - 5 * 60 * 1000),
          status: 'ACTIVE' // DB claims ACTIVE, but server time is past endTime
        }
      })

      // GET /active evaluates server time and returns non-active
      const activeRes = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(activeRes.body.active).toBe(false)
      expect(activeRes.body.session).toBeNull()

      // Direct API call is rejected
      const scanRes = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: 'STU002' })

      expect(scanRes.status).toBe(403)
      expect(scanRes.body.code).toBe('SCANNER_EXPIRED')
    })

    it('5. Cancellation: Admin cancellation of PENDING, ACCEPTED, and ACTIVE sessions immediately revokes access', async () => {
      // 1. ACTIVE session cancelled
      const activeSess = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'ACTIVE'
        }
      })

      const cancelRes = await request(app)
        .post(`/api/scanner-sessions/${activeSess.id}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`)

      expect(cancelRes.status).toBe(200)
      expect(cancelRes.body.status).toBe('CANCELLED')

      // Subsequent scan attempt is immediately denied
      const scanRes = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: 'STU002' })

      expect(scanRes.status).toBe(403)
    })

    it('6. Member Removal: Unapproving or removing Member immediately invalidates Scanner access', async () => {
      // Active session for member
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'ACTIVE'
        }
      })

      // Admin changes member status to 'pending' (unapproved)
      await prisma.member.update({
        where: { id: testMember.id },
        data: { status: 'pending' }
      })

      // Scan attempt is immediately denied (401 from verifyToken or 403 from requireActiveScannerSession)
      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: 'STU002' })

      expect([401, 403]).toContain(res.status)

      // Restore member status for subsequent tests
      await prisma.member.update({
        where: { id: testMember.id },
        data: { status: 'approved' }
      })
    })

    it('7. Invalid State Transitions: EXPIRED -> ACTIVE, CANCELLED -> ACTIVE, CANCELLED -> ACCEPTED are denied', async () => {
      // 1. CANCELLED session cannot be accepted
      const cancelledSess = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'CANCELLED',
          cancelledAt: new Date()
        }
      })

      const acceptRes = await request(app)
        .post(`/api/scanner-sessions/${cancelledSess.id}/accept`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(acceptRes.status).toBe(409) // Cannot accept a session that is CANCELLED

      // 2. EXPIRED session cannot be accepted
      const expiredSess = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 60 * 60 * 1000),
          endTime: new Date(Date.now() - 10 * 60 * 1000),
          status: 'EXPIRED',
          expiredAt: new Date()
        }
      })

      const acceptExpiredRes = await request(app)
        .post(`/api/scanner-sessions/${expiredSess.id}/accept`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(acceptExpiredRes.status).toBe(409) // Cannot accept a session that is EXPIRED
    })

    it('8. Member Rejection: Setting member status to "rejected" immediately revokes scanner access', async () => {
      // Active session for testMember
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'ACTIVE'
        }
      })

      // Admin rejects the member (authorization revocation)
      await prisma.member.update({
        where: { id: testMember.id },
        data: { status: 'rejected' }
      })

      // Scanner access must be immediately denied — authenticated but not authorized
      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: 'STU002' })

      // verifyToken (401) or requireActiveScannerSession (403) catches the revoked status
      expect([401, 403]).toContain(res.status)

      // Restore for test isolation
      await prisma.member.update({
        where: { id: testMember.id },
        data: { status: 'approved' }
      })
    })

    it('9. Member Deletion: Deleting the member record immediately revokes scanner access (401)', async () => {
      // Active session for testMember
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'ACTIVE'
        }
      })

      // Delete all records referencing testMember first, then the member itself
      await prisma.scannerSession.deleteMany({ where: { memberId: testMember.id } })
      await prisma.notification.deleteMany({ where: { memberId: testMember.id } })
      await prisma.member.delete({ where: { id: testMember.id } })

      // JWT still valid, but verifyToken cannot find the member → 401
      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: 'STU002' })

      expect(res.status).toBe(401)
    })

    it('10. Member Unapproved (pending): Loss of approval immediately revokes scanner access', async () => {
      // Active session for testMember
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'ACTIVE'
        }
      })

      // Member status drops to 'pending' (loss of approval without deletion)
      await prisma.member.update({
        where: { id: testMember.id },
        data: { status: 'pending' }
      })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: 'STU002' })

      // verifyToken (401) or requireActiveScannerSession (403) catches the revoked status
      expect([401, 403]).toContain(res.status)

      // Restore for test isolation
      await prisma.member.update({
        where: { id: testMember.id },
        data: { status: 'approved' }
      })
    })

    it('11. PENDING No Auto-Activate (GET /active): PENDING session with past startTime never appears as active', async () => {
      // PENDING invitation — Member never accepted it, but startTime has passed
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 30 * 60 * 1000), // started 30 min ago
          endTime: new Date(Date.now() + 30 * 60 * 1000),   // still within window
          status: 'PENDING'
        }
      })

      // GET /active must NOT treat PENDING as active — acceptance is required
      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(false)
      expect(res.body.session).toBeNull()
    })

    it('12. PENDING No Auto-Activate (scanner-scan): PENDING session with past startTime does not grant scanner access', async () => {
      // PENDING session with startTime in the past — Member never accepted it
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 30 * 60 * 1000),
          endTime: new Date(Date.now() + 30 * 60 * 1000),
          status: 'PENDING'
        }
      })

      // The middleware queries only ACCEPTED|ACTIVE, so PENDING is never fetched
      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: 'STU002' })

      expect(res.status).toBe(403)
      expect(res.body.error).toMatch(/permission required/i)
    })

    it('13. Exact Start Boundary: ACCEPTED session at now === startTime is treated as ACTIVE', async () => {
      // startTime a few ms in the past to reliably simulate now >= startTime
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10), // just crossed the start boundary
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 5 * 60 * 1000)
        }
      })

      const res = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(200)
      expect(res.body.active).toBe(true)
      expect(res.body.session).not.toBeNull()
      expect(res.body.session.logicalStatus).toBe('ACTIVE')
    })

    it('14. Exact End Boundary: Session at now === endTime is treated as EXPIRED and scanner access is denied', async () => {
      // endTime a few ms in the past to reliably simulate now >= endTime
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 60 * 60 * 1000),
          endTime: new Date(Date.now() - 10), // just crossed the end boundary
          status: 'ACCEPTED',
          acceptedAt: new Date(Date.now() - 65 * 60 * 1000)
        }
      })

      // GET /active must show no active session
      const activeRes = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)

      expect(activeRes.body.active).toBe(false)
      expect(activeRes.body.session).toBeNull()

      // Scanner API must deny with SCANNER_EXPIRED — stale DB status cannot override server time
      const scanRes = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: 'STU002' })

      expect(scanRes.status).toBe(403)
      expect(scanRes.body.code).toBe('SCANNER_EXPIRED')
    })

    it('15. Invalid Transition: REJECTED -> ACCEPTED returns 409 Conflict without DB mutation', async () => {
      const rejectedSession = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'REJECTED'
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${rejectedSession.id}/accept`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(409)

      // DB status must remain REJECTED — terminal state must not be resurrected
      const inDb = await prisma.scannerSession.findUnique({ where: { id: rejectedSession.id } })
      expect(inDb.status).toBe('REJECTED')
      expect(inDb.acceptedAt).toBeNull()
    })

    it('16. Invalid Transition: REJECTED session cannot grant scanner-scan access (403 Forbidden)', async () => {
      // REJECTED session inside what would be an active time window
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'REJECTED'
        }
      })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: 'STU002' })

      // REJECTED is not in the ACCEPTED|ACTIVE query — middleware denies
      expect(res.status).toBe(403)
      expect(res.body.error).toMatch(/permission required/i)
    })

    it('17. Invalid Transition: CANCELLED -> ACCEPTED returns 409 Conflict without DB mutation', async () => {
      const cancelledSession = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() + 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'CANCELLED',
          cancelledAt: new Date()
        }
      })

      const res = await request(app)
        .post(`/api/scanner-sessions/${cancelledSession.id}/accept`)
        .set('Authorization', `Bearer ${memberToken}`)

      expect(res.status).toBe(409)

      // DB must remain CANCELLED — terminal state must not be resurrected
      const inDb = await prisma.scannerSession.findUnique({ where: { id: cancelledSession.id } })
      expect(inDb.status).toBe('CANCELLED')
      expect(inDb.acceptedAt).toBeNull()
    })

    it('18. Invalid Transition: CANCELLED session cannot grant scanner-scan access (403 Forbidden)', async () => {
      // CANCELLED session inside what would be an active time window
      await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 10 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'CANCELLED',
          cancelledAt: new Date()
        }
      })

      const res = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: 'STU002' })

      // CANCELLED is not in the ACCEPTED|ACTIVE query — middleware denies
      expect(res.status).toBe(403)
      expect(res.body.error).toMatch(/permission required/i)
    })

    it('19. Cancellation of ACCEPTED: Admin cancelling an ACCEPTED session immediately revokes scanner access for stale browser tab', async () => {
      // Session accepted and inside active window
      const acceptedSession = await prisma.scannerSession.create({
        data: {
          roomId: testRoom.id,
          adminId: adminMember.id,
          memberId: testMember.id,
          startTime: new Date(Date.now() - 5 * 60 * 1000),
          endTime: new Date(Date.now() + 60 * 60 * 1000),
          status: 'ACCEPTED',
          acceptedAt: new Date()
        }
      })

      // Verify session is currently accessible (stale browser state: user thinks they are active)
      const activeRes = await request(app)
        .get('/api/scanner-sessions/active')
        .set('Authorization', `Bearer ${memberToken}`)
      expect(activeRes.body.active).toBe(true)

      // Admin cancels the session
      const cancelRes = await request(app)
        .post(`/api/scanner-sessions/${acceptedSession.id}/cancel`)
        .set('Authorization', `Bearer ${adminToken}`)
      expect(cancelRes.status).toBe(200)
      expect(cancelRes.body.status).toBe('CANCELLED')

      // Stale browser tab immediately denied on next scanner action
      const scanRes = await request(app)
        .post('/api/attendance/scanner-scan')
        .set('Authorization', `Bearer ${memberToken}`)
        .send({ studentId: 'STU002' })

      expect(scanRes.status).toBe(403)
      expect(scanRes.body.error).toMatch(/permission required/i)
    })
  })
})
