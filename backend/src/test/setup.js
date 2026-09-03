import { describe, beforeAll, afterAll, beforeEach, jest } from '@jest/globals'
import { PrismaClient } from '@prisma/client'
import './env.js'

const prisma = new PrismaClient()

beforeAll(async () => {
  jest.setTimeout(30000)
  await prisma.$connect()
})

beforeEach(async () => {
  // Clean database before each test in strict foreign-key order
  await prisma.review.deleteMany()
  await prisma.absenceReport.deleteMany()
  await prisma.attendanceRecord.deleteMany()
  await prisma.scannerSession.deleteMany()
  await prisma.eventAttendance.deleteMany()
  await prisma.eventParticipant.deleteMany()
  await prisma.event.deleteMany()
  await prisma.holiday.deleteMany()
  await prisma.qRToken.deleteMany()
  await prisma.headAttendance.deleteMany()
  await prisma.notification.deleteMany()
  await prisma.pushSubscription.deleteMany()
  await prisma.refreshToken.deleteMany()
  await prisma.member.deleteMany()
  await prisma.room.deleteMany()
  await prisma.auditLog.deleteMany()
})

afterAll(async () => {
  await prisma.$disconnect()
})

export { prisma }
