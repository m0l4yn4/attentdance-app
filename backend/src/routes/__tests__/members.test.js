import request from 'supertest'
import express from 'express'
import membersRouter from '../members.js'
import authRouter from '../auth.js'
import { prisma } from '../../test/setup.js'

const app = express()
app.use(express.json())
app.use('/api/auth', authRouter)
app.use('/api/members', membersRouter)

describe('Members Routes', () => {
  let adminToken
  let testRoom
  let testMember

  beforeEach(async () => {
    const bcrypt = await import('bcryptjs')
    
    // Create test room
    testRoom = await prisma.room.create({
      data: {
        code: 'TEST123',
        name: 'Test Room',
        adminName: 'Test Admin',
        adminPass: await bcrypt.hash('admin123', 10),
      },
    })

    // Create admin member
    const adminMember = await prisma.member.create({
      data: {
        studentId: 'ADMIN001',
        name: 'Admin User',
        password: await bcrypt.hash('admin123', 10),
        roomId: testRoom.id,
        status: 'approved',
        isAdmin: true,
        color: '#3b82f6',
      },
    })

    // Create test member
    testMember = await prisma.member.create({
      data: {
        studentId: 'STU001',
        name: 'Test Member',
        password: await bcrypt.hash('member123', 10),
        roomId: testRoom.id,
        status: 'approved',
        color: '#10b981',
      },
    })

    // Login as admin to get token
    const loginResponse = await request(app)
      .post('/api/auth/admin-login')
      .send({
        roomCode: 'TEST123',
        password: 'admin123',
      })

    adminToken = loginResponse.body.token
  })

  describe('GET /api/members', () => {
    it('should return all approved members for admin', async () => {
      const response = await request(app)
        .get('/api/members')
        .set('Authorization', `Bearer ${adminToken}`)

      expect(response.status).toBe(200)
      expect(Array.isArray(response.body)).toBe(true)
      expect(response.body.length).toBeGreaterThan(0)
    })

    it('should reject request without authentication', async () => {
      const response = await request(app)
        .get('/api/members')

      expect(response.status).toBe(401)
    })
  })

  describe('GET /api/members/pending', () => {
    it('should return pending members', async () => {
      const bcrypt = await import('bcryptjs')
      
      // Create pending member
      await prisma.member.create({
        data: {
          studentId: 'STU002',
          name: 'Pending Member',
          password: await bcrypt.hash('pass123', 10),
          roomId: testRoom.id,
          status: 'pending',
          color: '#f59e0b',
        },
      })

      const response = await request(app)
        .get('/api/members/pending')
        .set('Authorization', `Bearer ${adminToken}`)

      expect(response.status).toBe(200)
      expect(Array.isArray(response.body)).toBe(true)
      expect(response.body.some(m => m.status === 'pending')).toBe(true)
    })
  })

  describe('POST /api/members', () => {
    it('should create new member', async () => {
      const response = await request(app)
        .post('/api/members')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'New Member',
          password: 'newpass123',
          phone: '0812345678',
          note: 'Test note',
        })

      expect(response.status).toBe(201)
      expect(response.body).toHaveProperty('id')
      expect(response.body).toHaveProperty('studentId')
      expect(response.body.name).toBe('New Member')
    })

    it('should reject creation without required fields', async () => {
      const response = await request(app)
        .post('/api/members')
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          name: 'Incomplete Member',
          // Missing password
        })

      expect(response.status).toBe(400)
    })
  })

  describe('PATCH /api/members/:id/approve', () => {
    it('should approve pending member', async () => {
      const bcrypt = await import('bcryptjs')
      
      const pendingMember = await prisma.member.create({
        data: {
          studentId: 'STU003',
          name: 'Pending User',
          password: await bcrypt.hash('pass123', 10),
          roomId: testRoom.id,
          status: 'pending',
          color: '#f59e0b',
        },
      })

      const response = await request(app)
        .patch(`/api/members/${pendingMember.id}/approve`)
        .set('Authorization', `Bearer ${adminToken}`)

      expect(response.status).toBe(200)
      expect(response.body.status).toBe('approved')
    })

    it('should return 404 for non-existent member', async () => {
      const response = await request(app)
        .patch('/api/members/nonexistent/approve')
        .set('Authorization', `Bearer ${adminToken}`)

      expect(response.status).toBe(404)
    })
  })

  describe('PATCH /api/members/:id/reject', () => {
    it('should reject pending member with reason', async () => {
      const bcrypt = await import('bcryptjs')
      
      const pendingMember = await prisma.member.create({
        data: {
          studentId: 'STU004',
          name: 'Another Pending',
          password: await bcrypt.hash('pass123', 10),
          roomId: testRoom.id,
          status: 'pending',
          color: '#f59e0b',
        },
      })

      const response = await request(app)
        .patch(`/api/members/${pendingMember.id}/reject`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          reason: 'Invalid information provided',
        })

      expect(response.status).toBe(200)
      expect(response.body.status).toBe('rejected')
      expect(response.body.note).toBe('Invalid information provided')
    })
  })

  describe('DELETE /api/members/:id', () => {
    it('should delete member', async () => {
      const response = await request(app)
        .delete(`/api/members/${testMember.id}`)
        .set('Authorization', `Bearer ${adminToken}`)

      expect(response.status).toBe(200)
      expect(response.body).toHaveProperty('ok', true)

      // Verify deletion
      const deletedMember = await prisma.member.findUnique({
        where: { id: testMember.id },
      })
      expect(deletedMember).toBeNull()
    })

    it('should not allow deletion of admin', async () => {
      const adminMember = await prisma.member.findFirst({
        where: { roomId: testRoom.id, isAdmin: true },
      })

      const response = await request(app)
        .delete(`/api/members/${adminMember.id}`)
        .set('Authorization', `Bearer ${adminToken}`)

      expect(response.status).toBe(403)
    })
  })
})
