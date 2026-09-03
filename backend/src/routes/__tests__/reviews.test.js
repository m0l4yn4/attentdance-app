import request from 'supertest'
import express from 'express'
import jwt from 'jsonwebtoken'
import reviewRouter from '../reviews.js'
import { prisma } from '../../test/setup.js'

const app = express()
app.use(express.json())
app.use('/api/reviews', reviewRouter)

describe('Review routes', () => {
  let room
  let member
  let memberToken
  let superToken

  beforeEach(async () => {
    room = await prisma.room.create({ data: { code: 'REV001', name: 'Review Room', adminPass: 'hash' } })
    member = await prisma.member.create({
      data: { studentId: 'REV-1', name: 'Review Member', roomId: room.id, status: 'approved' }
    })
    memberToken = jwt.sign({
      role: 'member', memberId: member.id, name: member.name, roomId: room.id
    }, process.env.JWT_SECRET)
    superToken = jwt.sign({ role: 'superadmin' }, process.env.JWT_SECRET)
  })

  it('publishes one submitted review to unauthenticated visitors', async () => {
    const create = await request(app).post('/api/reviews')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ rating: 5, message: 'Very useful' })

    expect(create.status).toBe(201)
    expect(create.body).toMatchObject({ authorName: 'Review Member', rating: 5, message: 'Very useful' })

    const list = await request(app).get('/api/reviews')
    expect(list.status).toBe(200)
    expect(list.body).toHaveLength(1)
    expect(list.body[0].authorName).toBe('Review Member')
  })

  it('prevents authors from changing or submitting a second review', async () => {
    const first = await request(app).post('/api/reviews')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ rating: 4, message: 'First review' })

    const second = await request(app).post('/api/reviews')
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ rating: 5, message: 'Changed review' })

    expect(second.status).toBe(409)
    expect(second.body.review.id).toBe(first.body.id)

    const authorPatch = await request(app).patch(`/api/reviews/${first.body.id}`)
      .set('Authorization', `Bearer ${memberToken}`)
      .send({ rating: 1, message: 'Changed review' })
    expect(authorPatch.status).toBe(404)
  })

  it('allows only Super Admin to edit and exposes no delete endpoint', async () => {
    const review = await prisma.review.create({
      data: { authorKey: `member:${member.id}`, authorName: member.name, authorRole: 'member', rating: 3, message: 'Original' }
    })

    const adminPatch = await request(app).patch(`/api/reviews/${review.id}`)
      .set('Authorization', `Bearer ${superToken}`)
      .send({ rating: 5, message: 'Corrected' })
    expect(adminPatch.status).toBe(200)
    expect(adminPatch.body).toMatchObject({ rating: 5, message: 'Corrected' })

    const removal = await request(app).delete(`/api/reviews/${review.id}`)
      .set('Authorization', `Bearer ${superToken}`)
    expect(removal.status).toBe(404)
  })
})
