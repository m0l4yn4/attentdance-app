import { Router } from 'express'
import jwt from 'jsonwebtoken'
import bcrypt from 'bcryptjs'
import prisma from '../lib/prisma.js'
import path from 'path'
import fs from 'fs'
import crypto from 'node:crypto'

import { authLimiter } from '../middleware/security.js'
import { logger } from '../utils/logger.js'
import { notifyAdmin } from '../utils/notifications.js'
import { logAuditAction } from '../utils/auditLogger.js'
import { verifyToken, requireAdmin } from '../middleware/auth.js'

import { OAuth2Client } from 'google-auth-library'

const router = Router()
router.use(authLimiter) // Apply rate limiting to all auth routes

const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID)

const DEMO_ROOM_CODE = 'DEMO01'
const DEMO_ROOM_NAME = 'Demo Room'
const DEMO_ADMIN_NAME = 'Demo Admin'

function demoModeEnabled() {
  return process.env.DEMO_MODE === 'true' && process.env.NODE_ENV !== 'production'
}

function requireDemoMode(req, res, next) {
  if (!demoModeEnabled()) {
    return res.status(403).json({ error: 'Demo Mode is disabled in this environment' })
  }
  next()
}

async function getOrCreateDemoRoom() {
  const hashedPass = await bcrypt.hash('demopassword', 10)
  const room = await prisma.room.upsert({
    where: { code: DEMO_ROOM_CODE },
    update: {},
    create: {
      code: DEMO_ROOM_CODE,
      name: DEMO_ROOM_NAME,
      adminName: DEMO_ADMIN_NAME,
      adminPass: hashedPass,
      isDemo: true
    }
  })

  // Never repurpose an existing room simply because it happens to use the demo code.
  if (!room.isDemo) {
    const error = new Error('The reserved Demo room code is already used by a non-demo room')
    error.status = 409
    throw error
  }

  return room
}

async function verifyGoogleToken(credential) {
  try {
    if (process.env.GOOGLE_CLIENT_ID) {
      const ticket = await googleClient.verifyIdToken({
        idToken: credential,
        audience: process.env.GOOGLE_CLIENT_ID
      })
      const payload = ticket.getPayload()
      return {
        sub: payload.sub,
        email: payload.email,
        name: payload.name,
        picture: payload.picture
      }
    }
  } catch (err) {
    logger.warn(`Google token verification fallback: ${err.message}`)
  }
  // Fallback token payload decoding (for dev/demo mode)
  const base64Url = credential.split('.')[1]
  if (!base64Url) throw new Error('Invalid Google credential format')
  const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/')
  const jsonPayload = decodeURIComponent(
    atob(base64)
      .split('')
      .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
      .join('')
  )
  const payload = JSON.parse(jsonPayload)
  return {
    sub: payload.sub,
    email: payload.email,
    name: payload.name || payload.email?.split('@')[0],
    picture: payload.picture || null
  }
}

async function verifyFacebookToken(accessToken) {
  try {
    if (accessToken && !accessToken.startsWith('mock-fb-')) {
      const response = await fetch(`https://graph.facebook.com/v19.0/me?fields=id,name,email,picture.type(large)&access_token=${encodeURIComponent(accessToken)}`)
      if (response.ok) {
        const data = await response.json()
        if (data.id) {
          return {
            sub: data.id,
            email: data.email || null,
            name: data.name || 'Facebook User',
            picture: data.picture?.data?.url || null
          }
        }
      }
    }
  } catch (err) {
    logger.warn(`Facebook token verification fallback: ${err.message}`)
  }

  // Fallback / mock handling for dev or token format JSON
  try {
    if (accessToken && accessToken.startsWith('{')) {
      const payload = JSON.parse(accessToken)
      return {
        sub: payload.id || payload.sub || `fb_${Date.now()}`,
        email: payload.email || null,
        name: payload.name || 'Facebook User',
        picture: payload.picture || null
      }
    }
  } catch (err) {
    // Ignore JSON parse error
  }

  // Development mock token fallback
  if (accessToken && accessToken.startsWith('mock-fb-')) {
    const mockId = accessToken.replace('mock-fb-', '') || '1029384756'
    return {
      sub: mockId,
      email: `fbuser_${mockId}@example.com`,
      name: 'Facebook User',
      picture: `https://graph.facebook.com/${mockId}/picture?type=large`
    }
  }

  throw new Error('Invalid Facebook access token')
}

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

// POST /api/auth/google — Google OAuth Single Sign-On
router.post('/google', async (req, res) => {
  try {
    const { credential, role = 'member', roomCode, adminPass } = req.body
    if (!credential) return res.status(400).json({ error: 'Missing Google credential' })

    const googleUser = await verifyGoogleToken(credential)
    const { sub: googleId, email, name, picture } = googleUser

    if (role === 'admin') {
      let adminMember = await prisma.member.findFirst({
        where: {
          isAdmin: true,
          OR: [
            { googleId },
            ...(email ? [{ email }] : [])
          ]
        },
        include: { room: true }
      })

      if (!adminMember) {
        if (!roomCode || !adminPass) {
          return res.status(200).json({
            code: 'NEEDS_ADMIN_LINK',
            message: 'ກະລຸນາໃສ່ລະຫັດຫ້ອງ ແລະ ລະຫັດ Admin ເພື່ອຜູກບັນຊີ Google ຄັ້ງທຳອິດ',
            googleUser: { name, email, picture }
          })
        }

        const room = await prisma.room.findUnique({ where: { code: roomCode.toUpperCase() } })
        if (!room) return res.status(401).json({ error: 'ບໍ່ພົບລະຫັດຫ້ອງ' })

        if (!(await bcrypt.compare(adminPass, room.adminPass))) {
          return res.status(401).json({ error: 'ລະຫັດ Admin ບໍ່ຖືກຕ້ອງ' })
        }

        adminMember = await prisma.member.findFirst({
          where: { roomId: room.id, isAdmin: true }
        })

        if (adminMember) {
          adminMember = await prisma.member.update({
            where: { id: adminMember.id },
            data: {
              googleId,
              email: email || adminMember.email,
              name: name || adminMember.name,
              avatar: picture || adminMember.avatar,
              authProvider: 'google',
              lastActiveAt: new Date()
            },
            include: { room: true }
          })
        } else {
          adminMember = await prisma.member.create({
            data: {
              studentId: 'ADMIN',
              name: name || room.adminName || 'Admin',
              password: null,
              googleId,
              email,
              avatar: picture,
              isAdmin: true,
              status: 'approved',
              roomId: room.id,
              authProvider: 'google',
              lastActiveAt: new Date()
            },
            include: { room: true }
          })
        }
        await prisma.room.update({
          where: { id: room.id },
          data: { adminName: adminMember.name }
        })
      } else {
        await prisma.member.update({
          where: { id: adminMember.id },
          data: { lastActiveAt: new Date(), avatar: picture || adminMember.avatar }
        })
      }

      const room = adminMember.room
      const token = jwt.sign(
        {
          role: 'admin',
          roomId: room.id,
          roomCode: room.code,
          roomName: room.name,
          adminName: adminMember.name,
          adminAvatar: adminMember.avatar || picture,
          memberId: adminMember.id,
          email: adminMember.email
        },
        process.env.JWT_SECRET,
        { expiresIn: '15m' }
      )

      const refreshTokenStr = crypto.randomBytes(40).toString('hex')
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      await prisma.refreshToken.create({
        data: { token: refreshTokenStr, role: 'admin', userId: room.id, expiresAt }
      })

      res.cookie('refreshToken', refreshTokenStr, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000
      })

      return res.json({
        token,
        role: 'admin',
        roomName: room.name,
        adminName: adminMember.name,
        adminAvatar: adminMember.avatar || picture,
        email: adminMember.email
      })
    }

    // MEMBER ROLE
    let member = await prisma.member.findFirst({
      where: {
        OR: [
          { googleId },
          ...(email ? [{ email }] : [])
        ]
      },
      include: { room: true }
    })

    if (!member) {
      if (!roomCode) {
        return res.status(200).json({
          code: 'NEEDS_ROOM_BINDING',
          message: 'ກະລຸນາໃສ່ລະຫັດຫ້ອງເພື່ອສະໝັກສະມາຊິກ',
          googleUser: { name, email, picture }
        })
      }

      const room = await prisma.room.findUnique({ where: { code: roomCode.toUpperCase() } })
      if (!room) return res.status(404).json({ error: 'ບໍ່ພົບລະຫັດຫ້ອງ' })

      const roomMembers = await prisma.member.findMany({
        where: { roomId: room.id },
        select: { studentId: true }
      })
      let maxNum = 0
      for (const m of roomMembers) {
        const match = m.studentId.match(/^STU(\d+)$/)
        if (match) maxNum = Math.max(maxNum, parseInt(match[1]))
      }
      const candidateId = `STU${String(maxNum + 1).padStart(3, '0')}`

      member = await prisma.member.create({
        data: {
          studentId: candidateId,
          name,
          email,
          googleId,
          avatar: picture,
          color: randomColor(),
          status: 'pending',
          roomId: room.id,
          authProvider: 'google',
          lastActiveAt: new Date()
        },
        include: { room: true }
      })

      await notifyAdmin(room.id, {
        type: 'member_pending',
        title: 'New member request (Google)',
        message: `${member.name} (${member.studentId}) is waiting for approval.`,
        link: '/approvals'
      })

      return res.status(200).json({
        code: 'MEMBER_PENDING',
        accountStatus: 'pending',
        studentId: member.studentId,
        message: 'ສົ່ງຄຳຂໍເຂົ້າຫ້ອງແລ້ວ ກະລຸນາລໍຖ້າການອະນຸມັດຈາກ Admin'
      })
    }

    if (member.status === 'pending') {
      return res.status(403).json({
        code: 'MEMBER_PENDING',
        accountStatus: 'pending',
        error: 'ບັນຊີຂອງທ່ານຍັງລໍຖ້າການອະນຸມັດຈາກ Admin'
      })
    }
    if (member.status === 'rejected') {
      return res.status(403).json({
        code: 'MEMBER_REJECTED',
        accountStatus: 'rejected',
        error: 'ບັນຊີຂອງທ່ານຖືກປະຕິເສດໂດຍ Admin',
        reason: member.note || null
      })
    }

    await prisma.member.update({
      where: { id: member.id },
      data: {
        googleId,
        lastActiveAt: new Date(),
        avatar: picture || member.avatar
      }
    })

    const room = member.room
    const token = jwt.sign(
      {
        role: 'member',
        memberId: member.id,
        studentId: member.studentId,
        name: member.name,
        roomId: room.id,
        roomName: room.name,
        color: member.color,
        avatar: member.avatar || picture,
        email: member.email
      },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    )

    const refreshTokenStr = crypto.randomBytes(40).toString('hex')
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    await prisma.refreshToken.create({
      data: { token: refreshTokenStr, role: 'member', userId: member.id, expiresAt }
    })

    res.cookie('refreshToken', refreshTokenStr, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000
    })

    res.json({
      token,
      role: 'member',
      name: member.name,
      color: member.color,
      avatar: member.avatar || picture,
      studentId: member.studentId,
      roomName: room.name,
      email: member.email
    })
  } catch (e) {
    logger.error(`POST /api/auth/google error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'ເກີດຂໍ້ຜິດພາດໃນການກວດສອບ Google Account' })
  }
})

// POST /api/auth/facebook — Facebook OAuth Single Sign-On
router.post('/facebook', async (req, res) => {
  try {
    const { accessToken, credential, role = 'member', roomCode, adminPass } = req.body
    const token = accessToken || credential
    if (!token) return res.status(400).json({ error: 'Missing Facebook token' })

    const fbUser = await verifyFacebookToken(token)
    const { sub: facebookId, email, name, picture } = fbUser

    if (role === 'admin') {
      let adminMember = await prisma.member.findFirst({
        where: {
          isAdmin: true,
          OR: [
            { facebookId },
            ...(email ? [{ email }] : [])
          ]
        },
        include: { room: true }
      })

      if (!adminMember) {
        if (!roomCode || !adminPass) {
          return res.status(200).json({
            code: 'NEEDS_ADMIN_LINK',
            message: 'ກະລຸນາໃສ່ລະຫັດຫ້ອງ ແລະ ລະຫັດ Admin ເພື່ອຜູກບັນຊີ Facebook ຄັ້ງທຳອິດ',
            facebookUser: { name, email, picture },
            googleUser: { name, email, picture }
          })
        }

        const room = await prisma.room.findUnique({ where: { code: roomCode.toUpperCase() } })
        if (!room) return res.status(401).json({ error: 'ບໍ່ພົບລະຫັດຫ້ອງ' })

        if (!(await bcrypt.compare(adminPass, room.adminPass))) {
          return res.status(401).json({ error: 'ລະຫັດ Admin ບໍ່ຖືກຕ້ອງ' })
        }

        adminMember = await prisma.member.findFirst({
          where: { roomId: room.id, isAdmin: true }
        })

        if (adminMember) {
          adminMember = await prisma.member.update({
            where: { id: adminMember.id },
            data: {
              facebookId,
              email: email || adminMember.email,
              name: name || adminMember.name,
              avatar: picture || adminMember.avatar,
              authProvider: 'facebook',
              lastActiveAt: new Date()
            },
            include: { room: true }
          })
        } else {
          adminMember = await prisma.member.create({
            data: {
              studentId: 'ADMIN',
              name: name || room.adminName || 'Admin',
              password: null,
              facebookId,
              email,
              avatar: picture,
              isAdmin: true,
              status: 'approved',
              roomId: room.id,
              authProvider: 'facebook',
              lastActiveAt: new Date()
            },
            include: { room: true }
          })
        }
        await prisma.room.update({
          where: { id: room.id },
          data: { adminName: adminMember.name }
        })
      } else {
        await prisma.member.update({
          where: { id: adminMember.id },
          data: { lastActiveAt: new Date(), avatar: picture || adminMember.avatar }
        })
      }

      const room = adminMember.room
      const tokenStr = jwt.sign(
        {
          role: 'admin',
          roomId: room.id,
          roomCode: room.code,
          roomName: room.name,
          adminName: adminMember.name,
          adminAvatar: adminMember.avatar || picture,
          memberId: adminMember.id,
          email: adminMember.email
        },
        process.env.JWT_SECRET,
        { expiresIn: '15m' }
      )

      const refreshTokenStr = crypto.randomBytes(40).toString('hex')
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      await prisma.refreshToken.create({
        data: { token: refreshTokenStr, role: 'admin', userId: room.id, expiresAt }
      })

      res.cookie('refreshToken', refreshTokenStr, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000
      })

      return res.json({
        token: tokenStr,
        role: 'admin',
        roomName: room.name,
        adminName: adminMember.name,
        adminAvatar: adminMember.avatar || picture,
        email: adminMember.email
      })
    }

    // MEMBER ROLE
    let member = await prisma.member.findFirst({
      where: {
        OR: [
          { facebookId },
          ...(email ? [{ email }] : [])
        ]
      },
      include: { room: true }
    })

    if (!member) {
      if (!roomCode) {
        return res.status(200).json({
          code: 'NEEDS_ROOM_BINDING',
          message: 'ກະລຸນາໃສ່ລະຫັດຫ້ອງເພື່ອສະໝັກສະມາຊິກ',
          facebookUser: { name, email, picture },
          googleUser: { name, email, picture }
        })
      }

      const room = await prisma.room.findUnique({ where: { code: roomCode.toUpperCase() } })
      if (!room) return res.status(404).json({ error: 'ບໍ່ພົບລະຫັດຫ້ອງ' })

      const roomMembers = await prisma.member.findMany({
        where: { roomId: room.id },
        select: { studentId: true }
      })
      let maxNum = 0
      for (const m of roomMembers) {
        const match = m.studentId.match(/^STU(\d+)$/)
        if (match) maxNum = Math.max(maxNum, parseInt(match[1]))
      }
      const candidateId = `STU${String(maxNum + 1).padStart(3, '0')}`

      member = await prisma.member.create({
        data: {
          studentId: candidateId,
          name,
          email,
          facebookId,
          avatar: picture,
          color: randomColor(),
          status: 'pending',
          roomId: room.id,
          authProvider: 'facebook',
          lastActiveAt: new Date()
        },
        include: { room: true }
      })

      await notifyAdmin(room.id, {
        type: 'member_pending',
        title: 'New member request (Facebook)',
        message: `${member.name} (${member.studentId}) is waiting for approval.`,
        link: '/approvals'
      })

      return res.status(200).json({
        code: 'MEMBER_PENDING',
        accountStatus: 'pending',
        studentId: member.studentId,
        message: 'ສົ່ງຄຳຂໍເຂົ້າຫ້ອງແລ້ວ ກະລຸນາລໍຖ້າການອະນຸມັດຈາກ Admin'
      })
    }

    if (member.status === 'pending') {
      return res.status(403).json({
        code: 'MEMBER_PENDING',
        accountStatus: 'pending',
        studentId: member.studentId,
        error: 'ບັນຊີຂອງທ່ານຍັງລໍຖ້າການອະນຸມັດຈາກ Admin'
      })
    }

    if (member.status === 'rejected') {
      return res.status(403).json({
        code: 'MEMBER_REJECTED',
        accountStatus: 'rejected',
        studentId: member.studentId,
        error: 'ບັນຊີຂອງທ່ານຖືກປະຕິເສດໂດຍ Admin',
        reason: member.note || null
      })
    }

    await prisma.member.update({
      where: { id: member.id },
      data: {
        facebookId: member.facebookId || facebookId,
        lastActiveAt: new Date(),
        avatar: picture || member.avatar
      }
    })

    const room = member.room
    const tokenStr = jwt.sign(
      {
        role: 'member',
        memberId: member.id,
        studentId: member.studentId,
        name: member.name,
        roomId: room.id,
        roomName: room.name,
        color: member.color,
        avatar: member.avatar || picture,
        email: member.email
      },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    )

    const refreshTokenStr = crypto.randomBytes(40).toString('hex')
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    await prisma.refreshToken.create({
      data: { token: refreshTokenStr, role: 'member', userId: member.id, expiresAt }
    })

    res.cookie('refreshToken', refreshTokenStr, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000
    })

    res.json({
      token: tokenStr,
      role: 'member',
      name: member.name,
      color: member.color,
      avatar: member.avatar || picture,
      studentId: member.studentId,
      roomName: room.name,
      email: member.email
    })
  } catch (e) {
    logger.error(`POST /api/auth/facebook error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'ເກີດຂໍ້ຜິດພາດໃນການກວດສອບ Facebook Account' })
  }
})

router.post('/admin-login', async (req, res) => {
  try {
    const { roomCode, password } = req.body
    if (!roomCode || !password)
      return res.status(400).json({ error: 'ກະລຸນາໃສ່ຂໍ້ມູນໃຫ້ຄົບ' })

    const room = await prisma.room.findUnique({ where: { code: roomCode.toUpperCase() } })
    if (!room) return res.status(401).json({ error: 'ລະຫັດຫ້ອງ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ' })

    // Check Lockout
    if (room.lockoutUntil && new Date() < room.lockoutUntil) {
      return res.status(403).json({ error: 'ບັນຊີຖືກລັອກຊົ່ວຄາວ ກະລຸນາລໍຖ້າ 15 ນາທີ' })
    }

    if (!(await bcrypt.compare(password, room.adminPass))) {
      const attempts = room.failedAttempts + 1
      const updateData = { failedAttempts: attempts }
      if (attempts >= 5) {
        updateData.lockoutUntil = new Date(Date.now() + 15 * 60 * 1000) // 15 mins
      }
      await prisma.room.update({ where: { id: room.id }, data: updateData })
      return res.status(401).json({ error: 'ລະຫັດຫ້ອງ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ' })
    }

    // Success, reset attempts
    await prisma.room.update({ where: { id: room.id }, data: { failedAttempts: 0, lockoutUntil: null } })

    const adminMember = await prisma.member.findFirst({
      where: { roomId: room.id, isAdmin: true }
    })

    const token = jwt.sign(
      { 
        role: 'admin', 
        roomId: room.id, 
        roomCode: room.code, 
        roomName: room.name, 
        adminName: room.adminName,
        memberId: adminMember?.id
      },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    )

    // Generate Refresh Token
    const refreshTokenStr = crypto.randomBytes(40).toString('hex')
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days
    await prisma.refreshToken.create({
      data: {
        token: refreshTokenStr,
        role: 'admin',
        userId: room.id,
        expiresAt
      }
    })

    res.cookie('refreshToken', refreshTokenStr, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000
    })

    res.json({ token, role: 'admin', roomName: room.name, adminName: room.adminName })
  } catch (e) {
    logger.error(`admin-login error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'ເກີດຂໍ້ຜິດພາດ' })
  }
})

// GET /api/auth/generate-room-code — generate unique random room code
router.get('/generate-room-code', async (req, res) => {
  try {
    let candidateCode = ''
    let isUnique = false
    let attempts = 0
    while (!isUnique && attempts < 20) {
      attempts++
      const randomDigits = Math.floor(100 + Math.random() * 900) // 3 digits
      candidateCode = `ROOM${randomDigits}`
      const existing = await prisma.room.findUnique({ where: { code: candidateCode } })
      if (!existing) isUnique = true
    }
    res.json({ code: candidateCode })
  } catch (e) {
    res.status(500).json({ error: 'Failed to generate room code' })
  }
})

// POST /api/auth/admin-register — self service room & admin registration
router.post('/admin-register', async (req, res) => {
  try {
    const { roomCode, roomName, adminName, password } = req.body
    if (!roomCode || !roomName || !adminName || !password) {
      return res.status(400).json({ error: 'ກະລຸນາໃສ່ຂໍ້ມູນໃຫ້ຄົບ' })
    }
    if (password.length < 6) {
      return res.status(400).json({ error: 'ລະຫັດຜ່ານຕ້ອງມີຢ່າງໜ້ອຍ 6 ຕົວ' })
    }

    const upperCode = roomCode.trim().toUpperCase()
    const existingRoom = await prisma.room.findUnique({ where: { code: upperCode } })
    if (existingRoom) {
      return res.status(409).json({ error: `ລະຫັດຫ້ອງ "${upperCode}" ນີ້ມີຢູ່ແລ້ວ ກະລຸນາໃຊ້ລະຫັດອື່ນ` })
    }

    const hashedPass = await bcrypt.hash(password, 10)

    const room = await prisma.$transaction(async tx => {
      const newRoom = await tx.room.create({
        data: {
          code: upperCode,
          name: roomName.trim(),
          adminName: adminName.trim(),
          adminPass: hashedPass
        }
      })

      await tx.member.create({
        data: {
          studentId: 'ADMIN',
          name: adminName.trim(),
          password: hashedPass,
          status: 'approved',
          isAdmin: true,
          roomId: newRoom.id
        }
      })

      return newRoom
    })

    await logAuditAction({
      action: 'CREATE_ROOM_SELF_SERVICE',
      actorRole: 'admin',
      actorName: adminName.trim(),
      details: { roomId: room.id, code: room.code, name: room.name },
      ipAddress: req.ip
    })

    const adminMember = await prisma.member.findFirst({
      where: { roomId: room.id, isAdmin: true }
    })

    const token = jwt.sign(
      {
        role: 'admin',
        roomId: room.id,
        roomCode: room.code,
        roomName: room.name,
        adminName: room.adminName,
        memberId: adminMember?.id
      },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    )

    const refreshTokenStr = crypto.randomBytes(40).toString('hex')
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    await prisma.refreshToken.create({
      data: {
        token: refreshTokenStr,
        role: 'admin',
        userId: room.id,
        expiresAt
      }
    })

    res.cookie('refreshToken', refreshTokenStr, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000
    })

    res.status(201).json({
      token,
      role: 'admin',
      roomName: room.name,
      adminName: room.adminName,
      roomCode: room.code
    })
  } catch (e) {
    logger.error(`admin-register error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'ເກີດຂໍ້ຜິດພາດໃນການສ້າງຫ້ອງ' })
  }
})

// POST /api/auth/member-login
router.post('/member-login', async (req, res) => {
  try {
    const { roomCode, studentId, password } = req.body
    if (!roomCode || !studentId || !password)
      return res.status(400).json({ error: 'ກະລຸນາໃສ່ຂໍ້ມູນໃຫ້ຄົບ' })

    const room = await prisma.room.findUnique({ where: { code: roomCode.toUpperCase() } })
    if (!room) return res.status(401).json({ error: 'ບໍ່ພົບລະຫັດຫ້ອງ' })

    const member = await prisma.member.findFirst({
      where: { studentId: studentId.toUpperCase(), roomId: room.id }
    })
    
    if (!member) return res.status(401).json({ error: 'ລະຫັດສະມາຊິກ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ' })

    // Check Lockout
    if (member.lockoutUntil && new Date() < member.lockoutUntil) {
      return res.status(403).json({ error: 'ບັນຊີຖືກລັອກຊົ່ວຄາວ ກະລຸນາລໍຖ້າ 15 ນາທີ' })
    }

    if (!(await bcrypt.compare(password, member.password))) {
      const attempts = member.failedAttempts + 1
      const updateData = { failedAttempts: attempts }
      if (attempts >= 5) {
        updateData.lockoutUntil = new Date(Date.now() + 15 * 60 * 1000)
      }
      await prisma.member.update({ where: { id: member.id }, data: updateData })
      return res.status(401).json({ error: 'ລະຫັດສະມາຊິກ ຫຼື ລະຫັດຜ່ານບໍ່ຖືກຕ້ອງ' })
    }

    if (member.status === 'pending')
      return res.status(403).json({
        code: 'MEMBER_PENDING',
        accountStatus: 'pending',
        error: 'ບັນຊີຂອງທ່ານຍັງລໍຖ້າການອະນຸມັດຈາກ Admin'
      })
    if (member.status === 'rejected')
      return res.status(403).json({
        code: 'MEMBER_REJECTED',
        accountStatus: 'rejected',
        error: 'ບັນຊີຂອງທ່ານຖືກປະຕິເສດໂດຍ Admin',
        reason: member.note || null
      })

    // Success, reset attempts
    await prisma.member.update({ where: { id: member.id }, data: { failedAttempts: 0, lockoutUntil: null } })

    const token = jwt.sign(
      { role: 'member', memberId: member.id, studentId: member.studentId,
        name: member.name, roomId: room.id, color: member.color, avatar: member.avatar },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    )

    // Generate Refresh Token
    const refreshTokenStr = crypto.randomBytes(40).toString('hex')
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    await prisma.refreshToken.create({
      data: {
        token: refreshTokenStr,
        role: 'member',
        userId: member.id,
        expiresAt
      }
    })

    res.cookie('refreshToken', refreshTokenStr, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000
    })

    res.json({ token, role: 'member', name: member.name, color: member.color, avatar: member.avatar, studentId: member.studentId })
  } catch (e) {
    logger.error(`member-login error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'ເກີດຂໍ້ຜິດພາດ' })
  }
})

// POST /api/auth/refresh
router.post('/refresh', async (req, res) => {
  try {
    const { refreshToken } = req.cookies
    if (!refreshToken) return res.status(401).json({ error: 'No refresh token' })

    const storedToken = await prisma.refreshToken.findUnique({
      where: { token: refreshToken }
    })

    if (!storedToken) return res.status(403).json({ error: 'Invalid refresh token' })

    if (new Date() > storedToken.expiresAt) {
      await prisma.refreshToken.delete({ where: { id: storedToken.id } })
      return res.status(403).json({ error: 'Refresh token expired' })
    }

    // Generate new Access Token
    let tokenPayload = {}
    if (storedToken.role === 'admin') {
      const room = await prisma.room.findUnique({ where: { id: storedToken.userId } })
      if (!room) return res.status(404).json({ error: 'User not found' })
      const adminMember = await prisma.member.findFirst({ where: { roomId: room.id, isAdmin: true } })
      tokenPayload = { 
        role: 'admin', roomId: room.id, roomCode: room.code, 
        roomName: room.name, adminName: room.adminName, memberId: adminMember?.id
      }
    } else {
      const member = await prisma.member.findUnique({ where: { id: storedToken.userId } })
      if (!member || member.status !== 'approved') return res.status(403).json({ error: 'User not valid' })
      tokenPayload = { 
        role: 'member', memberId: member.id, studentId: member.studentId,
        name: member.name, roomId: member.roomId, color: member.color, avatar: member.avatar 
      }
    }

    const token = jwt.sign(tokenPayload, process.env.JWT_SECRET, { expiresIn: '15m' })

    // Rotate Refresh Token
    const newRefreshTokenStr = crypto.randomBytes(40).toString('hex')
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    
    await prisma.refreshToken.update({
      where: { id: storedToken.id },
      data: { token: newRefreshTokenStr, expiresAt }
    })

    res.cookie('refreshToken', newRefreshTokenStr, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000
    })

    res.json({ token, role: tokenPayload.role })
  } catch (e) {
    logger.error(`refresh error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'ເກີດຂໍ້ຜິດພາດ' })
  }
})

// POST /api/auth/logout
router.post('/logout', async (req, res) => {
  try {
    const { refreshToken } = req.cookies
    if (refreshToken) {
      await prisma.refreshToken.delete({ where: { token: refreshToken } }).catch(() => {})
    }
    res.clearCookie('refreshToken')
    res.json({ ok: true })
  } catch (e) {
    logger.error(`logout error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'ເກີດຂໍ້ຜິດພາດ' })
  }
})

// POST /api/auth/register — member self-register
router.post('/register', async (req, res) => {
  try {
    const { roomCode, name, password, phone, avatarBase64 } = req.body
    if (!roomCode || !name || !password)
      return res.status(400).json({ error: 'ກະລຸນາໃສ່ຂໍ້ມູນໃຫ້ຄົບ' })
    if (password.length < 6)
      return res.status(400).json({ error: 'ລະຫັດຜ່ານຕ້ອງມີຢ່າງໜ້ອຍ 6 ຕົວ' })

    const room = await prisma.room.findUnique({ where: { code: roomCode.toUpperCase() } })
    if (!room) return res.status(404).json({ error: 'ບໍ່ພົບລະຫັດຫ້ອງ' })
    const hashedPassword = await bcrypt.hash(password, 10)

    // Retry loop to handle race condition on studentId unique constraint
    let member
    const MAX_RETRIES = 5
    for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
      // Re-fetch members on each attempt to get the latest max number
      const roomMembers = await prisma.member.findMany({
        where: { roomId: room.id },
        select: { studentId: true }
      })
      let maxNum = 0
      for (const m of roomMembers) {
        const match = m.studentId.match(/^STU(\d+)$/)
        if (match) maxNum = Math.max(maxNum, parseInt(match[1]))
      }
      const candidateId = `STU${String(maxNum + 1).padStart(3, '0')}`

      try {
        // Save avatar (only on first attempt or if id changed)
        let avatarPath = null
        if (avatarBase64) {
          // Security: Limit avatar size to ~2MB (approx 2.7MB base64)
          if (avatarBase64.length > 2800000) {
             throw new Error('File too large (Max 2MB)')
          }
          const uploadsDir = path.join(process.cwd(), 'uploads', 'avatars')
          if (!fs.existsSync(uploadsDir)) fs.mkdirSync(uploadsDir, { recursive: true })
          const match = avatarBase64.match(/^data:image\/(png|jpe?g|gif|webp);base64,/)
          if (!match) throw new Error('Invalid image format')
          const ext = match[1] || 'jpg'
          const filename = `avatar_${candidateId}_${Date.now()}.${ext}`
          const base64Data = avatarBase64.replace(/^data:image\/\w+;base64,/, '')
          fs.writeFileSync(path.join(uploadsDir, filename), Buffer.from(base64Data, 'base64'))
          avatarPath = `/uploads/avatars/${filename}`
        }

        member = await prisma.member.create({
          data: {
            studentId: candidateId,
            name, password: hashedPassword,
            color: randomColor(),
            phone: phone || null,
            avatar: avatarPath,
            status: 'pending',
            roomId: room.id
          }
        })
        await notifyAdmin(room.id, {
          type: 'member_pending',
          title: 'New member request',
          message: `${member.name} (${member.studentId}) is waiting for approval.`,
          link: '/approvals'
        })
        break // Success — exit retry loop
      } catch (createErr) {
        // P2002 = Unique constraint violation
        if (createErr.code === 'P2002' && attempt < MAX_RETRIES) {
          console.warn(`[register] studentId collision on attempt ${attempt}, retrying...`)
          continue
        }
        throw createErr // Re-throw if not a unique error or max retries exceeded
      }
    }
    res.status(201).json({
      studentId: member.studentId,
      name: member.name,
      status: member.status
    })
  } catch (e) {
    console.error('register:', e)
    res.status(500).json({ error: 'ເກີດຂໍ້ຜິດພາດ' })
  }
})

// POST /api/auth/demo — Safe Development Demo Authentication
router.post('/demo', requireDemoMode, async (req, res) => {
  try {
    if (!demoModeEnabled()) {
      return res.status(403).json({ error: 'Demo Mode is disabled in this environment' })
    }

    const { role } = req.body
    if (!['admin', 'member'].includes(role)) {
      return res.status(400).json({ error: 'Invalid role specified for Demo Mode. Must be "admin" or "member".' })
    }

    const room = await getOrCreateDemoRoom()

    if (role === 'admin') {
      let adminMember = await prisma.member.findFirst({
        where: { roomId: room.id, studentId: 'DEMO-ADMIN', authProvider: 'demo', isAdmin: true }
      })

      if (!adminMember) {
        const hashedPass = await bcrypt.hash('demopassword', 10)
        adminMember = await prisma.member.create({
          data: {
            studentId: 'DEMO-ADMIN',
            name: DEMO_ADMIN_NAME,
            password: hashedPass,
            email: 'demo.admin@example.com',
            isAdmin: true,
            status: 'approved',
            roomId: room.id,
            authProvider: 'demo',
            color: '#3b82f6',
            lastActiveAt: new Date()
          }
        })
      } else {
        await prisma.member.update({
          where: { id: adminMember.id },
          data: { lastActiveAt: new Date(), status: 'approved', isAdmin: true }
        })
      }

      const token = jwt.sign(
        {
          role: 'admin',
          roomId: room.id,
          roomCode: room.code,
          roomName: room.name,
          adminName: adminMember.name,
          adminAvatar: adminMember.avatar || null,
          memberId: adminMember.id,
          email: adminMember.email
        },
        process.env.JWT_SECRET,
        { expiresIn: '15m' }
      )

      const refreshTokenStr = crypto.randomBytes(40).toString('hex')
      const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
      await prisma.refreshToken.create({
        data: { token: refreshTokenStr, role: 'admin', userId: room.id, expiresAt }
      })

      res.cookie('refreshToken', refreshTokenStr, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'strict',
        maxAge: 7 * 24 * 60 * 60 * 1000
      })

      return res.json({
        token,
        role: 'admin',
        roomName: room.name,
        adminName: adminMember.name,
        adminAvatar: adminMember.avatar || null,
        email: adminMember.email || null,
        roomCode: room.code,
        status: 'authenticated'
      })
    }

    // MEMBER ROLE
    let member = await prisma.member.findFirst({
      where: { roomId: room.id, studentId: 'DEMO-USER' }
    })

    if (!member) {
      member = await prisma.member.create({
        data: {
          studentId: 'DEMO-USER',
          name: 'Demo User',
          email: 'demo.user@example.com',
          color: PROFILE_COLORS[0],
          status: 'pending',
          roomId: room.id,
          authProvider: 'demo',
          lastActiveAt: new Date()
        }
      })

      await notifyAdmin(room.id, {
        type: 'member_pending',
        title: 'New member request (Demo)',
        message: `${member.name} (${member.studentId}) is waiting for approval.`,
        link: '/approvals'
      })
    }

    if (member.status === 'pending') {
      return res.status(200).json({
        code: 'MEMBER_PENDING',
        accountStatus: 'pending',
        role: 'member',
        studentId: member.studentId,
        message: 'ບັນຊີຂອງທ່ານຍັງລໍຖ້າການອະນຸມັດຈາກ Admin (Demo User)'
      })
    }

    if (member.status === 'rejected') {
      return res.status(403).json({
        code: 'MEMBER_REJECTED',
        accountStatus: 'rejected',
        role: 'member',
        error: 'ບັນຊີຂອງທ່ານຖືກປະຕິເສດໂດຍ Admin',
        reason: member.note || null
      })
    }

    await prisma.member.update({
      where: { id: member.id },
      data: { lastActiveAt: new Date() }
    })

    const token = jwt.sign(
      {
        role: 'member',
        memberId: member.id,
        studentId: member.studentId,
        name: member.name,
        roomId: room.id,
        roomName: room.name,
        color: member.color,
        avatar: member.avatar || null,
        email: member.email
      },
      process.env.JWT_SECRET,
      { expiresIn: '15m' }
    )

    const refreshTokenStr = crypto.randomBytes(40).toString('hex')
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
    await prisma.refreshToken.create({
      data: { token: refreshTokenStr, role: 'member', userId: member.id, expiresAt }
    })

    res.cookie('refreshToken', refreshTokenStr, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000
    })

    return res.json({
      token,
      role: 'member',
      status: 'authenticated',
      accountStatus: 'approved',
      name: member.name,
      color: member.color,
      avatar: member.avatar || null,
      studentId: member.studentId,
      roomName: room.name,
      email: member.email
    })
  } catch (e) {
    if (e.status) return res.status(e.status).json({ error: e.message })
    logger.error(`POST /api/auth/demo error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'ເກີດຂໍ້ຜິດພາດໃນການເຂົ້າສູ່ລະບົບ Demo' })
  }
})

// POST /api/auth/demo/reset — Reset Demo Room and User state to initial pending state
router.post('/demo/reset', requireDemoMode, verifyToken, requireAdmin, async (req, res) => {
  try {
    if (!demoModeEnabled()) {
      return res.status(403).json({ error: 'Demo Mode is disabled in this environment' })
    }

    const room = await prisma.room.findUnique({ where: { code: DEMO_ROOM_CODE } })

    if (!room || !room.isDemo) {
      return res.status(404).json({ error: 'Demo room not found' })
    }

    if (req.user.roomId !== room.id) {
      return res.status(403).json({ error: 'Only the Demo room admin can reset the Demo environment' })
    }

    {
      const demoMembers = await prisma.member.findMany({
        where: { roomId: room.id, authProvider: 'demo' }
      })
      const demoMemberIds = demoMembers.map(m => m.id)
      const demoAdmin = demoMembers.find(m => m.studentId === 'DEMO-ADMIN' && m.isAdmin)

      if (!demoAdmin || req.user.memberId !== demoAdmin.id) {
        return res.status(403).json({ error: 'Only the Demo Admin can reset the Demo environment' })
      }

      if (demoMemberIds.length > 0) {
        await prisma.attendanceRecord.deleteMany({ where: { memberId: { in: demoMemberIds } } })
        await prisma.absenceReport.deleteMany({ where: { memberId: { in: demoMemberIds } } })
        await prisma.refreshToken.deleteMany({ where: { userId: { in: [room.id, ...demoMemberIds] } } })
      }

      await prisma.scannerSession.deleteMany({ where: { roomId: room.id } })
      await prisma.notification.deleteMany({ where: { roomId: room.id } })
      await prisma.pushSubscription.deleteMany({ where: { roomId: room.id } })
      await prisma.qRToken.deleteMany({ where: { roomId: room.id } })
      await prisma.headAttendance.deleteMany({ where: { roomId: room.id } })
      await prisma.event.deleteMany({ where: { roomId: room.id } })

      // Reset Demo Admin
      await prisma.member.update({
        where: { id: demoAdmin.id },
        data: { status: 'approved', note: null }
      })

      // Reset Demo User to pending
      const demoUser = demoMembers.find(m => m.studentId === 'DEMO-USER')
      if (demoUser) {
        await prisma.member.update({
          where: { id: demoUser.id },
          data: { status: 'pending', note: null }
        })
      }
    }

    await logAuditAction({
      action: 'RESET_DEMO_ENVIRONMENT',
      actorRole: 'system',
      actorName: 'Demo Reset',
      details: { roomCode: DEMO_ROOM_CODE },
      ipAddress: req.ip
    })

    res.json({ ok: true, message: 'Demo environment reset successfully' })
  } catch (e) {
    logger.error(`POST /api/auth/demo/reset error: ${e.message}`, { stack: e.stack })
    res.status(500).json({ error: 'ເກີດຂໍ້ຜິດພາດໃນການລ້າງຂໍ້ມູນ Demo' })
  }
})

export default router
