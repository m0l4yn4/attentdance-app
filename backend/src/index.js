import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import path from 'path'
import { fileURLToPath } from 'url'
import cookieParser from 'cookie-parser'
import authRoutes from './routes/auth.js'
import memberRoutes from './routes/members.js'
import attendanceRoutes from './routes/attendance.js'
import qrRoutes from './routes/qr.js'
import superRoutes from './routes/superadmin.js'
import absenceRoutes from './routes/absence.js'
import holidayRoutes from './routes/holidays.js'
import exportRoutes from './routes/export.js'
import notificationRoutes from './routes/notifications.js'
import pushRoutes from './routes/push.js'
import eventRoutes from './routes/events.js'
import scannerSessionRoutes from './routes/scannerSessions.js'
import reviewRoutes from './routes/reviews.js'
import { catchUpAbsences } from './utils/autoAbsence.js'

import helmet from 'helmet'
import { apiLimiter } from './middleware/security.js'
import { logger } from './utils/logger.js'

const app = express()
const PORT = process.env.PORT || 4000
const __dirname = path.dirname(fileURLToPath(import.meta.url))

const requiredEnvironment = ['JWT_SECRET', 'QR_SECRET', 'SUPER_ADMIN_PASSWORD']
const missingEnvironment = requiredEnvironment.filter(name => !process.env[name]?.trim())

if (missingEnvironment.length) {
  throw new Error(`Missing required environment variables: ${missingEnvironment.join(', ')}`)
}

// Security Middleware
app.use(helmet()) // Sets various security headers
app.use('/api', apiLimiter) // Apply rate limiting to all /api routes

app.use(cors({ 
  origin: process.env.FRONTEND_URL, 
  credentials: true 
}))
app.use(cookieParser())
app.use(express.json({ limit: '5mb' })) // Reduced from 10mb for better DoS protection
app.use(express.urlencoded({ limit: '5mb', extended: true }))
app.use('/uploads', express.static(path.join(__dirname, '../uploads')))

app.use('/api/auth', authRoutes)
app.use('/api/members', memberRoutes)
app.use('/api/attendance', attendanceRoutes)
app.use('/api/qr', qrRoutes)
app.use('/api/super', superRoutes)
app.use('/api/absence', absenceRoutes)
app.use('/api/holidays', holidayRoutes)
app.use('/api/export', exportRoutes)
app.use('/api/notifications', notificationRoutes)
app.use('/api/push', pushRoutes)
app.use('/api/events', eventRoutes)
app.use('/api/scanner-sessions', scannerSessionRoutes)
app.use('/api/reviews', reviewRoutes)

app.get('/api/health', (_, res) => res.json({ ok: true }))

// Improved Error Handler
app.use((err, req, res, next) => {
  logger.error(`[Error] ${req.method} ${req.path}: ${err.message}`, { stack: err.stack })
  
  const status = err.status || 500
  const message = process.env.NODE_ENV === 'production' 
    ? 'Server Error' 
    : err.message || 'Server Error'

  res.status(status).json({ error: message })
})

app.listen(PORT, () => {
  logger.info(`✅ Server running on http://localhost:${PORT}`)
  
  // Run auto absence catch-up in background (don't block server start)
  // Delay by 5 seconds to let server start first
  setTimeout(() => {
    catchUpAbsences().catch(err => {
      logger.error('[Startup] Auto-absence failed:', err)
    })
  }, 5000)
  
  // And run every 5 minutes (300000 ms)
  setInterval(() => {
    catchUpAbsences().catch(err => {
      logger.error('[Scheduled] Auto-absence failed:', err)
    })
  }, 300000)
})
