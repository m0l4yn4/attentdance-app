import prisma from '../lib/prisma.js'
import { getLocalDateString, getLocalMinutes, getDayOfWeekFromDateString } from './date.js'
import { logger } from './logger.js'



// Helper to get past days (YYYY-MM-DD) up to 'daysAgo'
function getPastDays(daysAgo) {
  const dates = []
  const now = new Date()
  for (let i = 0; i <= daysAgo; i++) {
    const d = new Date(now)
    d.setDate(d.getDate() - i)
    dates.push(getLocalDateString(d))
  }
  return dates
}

export async function catchUpAbsences() {
  const startTime = Date.now()
  logger.info('[AutoAbsence] Running catch-up job...')
  try {
    const today = getLocalDateString()
    const now = new Date()
    const tot = getLocalMinutes(now)
    
    // Check last 3 days instead of 7 for better performance
    const dates = getPastDays(3)
    
    // Sessions that should be closed today
    const closedToday = []
    if (tot >= 690) closedToday.push('morning')   // 11:30
    if (tot >= 930) closedToday.push('afternoon') // 15:30

    const members = await prisma.member.findMany({
      where: { status: 'approved' },
      select: { id: true, roomId: true, createdAt: true }
    })
    
    if (members.length === 0) {
      logger.info('[AutoAbsence] No approved members found.')
      return
    }

    logger.info(`[AutoAbsence] Processing ${members.length} members for ${dates.length} days`)

    // Fetch all holidays in these dates
    const holidays = await prisma.holiday.findMany({
      where: { date: { in: dates } },
      select: { roomId: true, date: true, isGlobal: true }
    })
    
    // Create quick lookup for holidays: "roomId|date"
    const holidaySet = new Set(
      holidays.flatMap(h => h.isGlobal ? [`global|${h.date}`] : [`${h.roomId}|${h.date}`])
    )

    // Fetch existing attendance records for these dates only (not all members)
    const existingRecords = await prisma.attendanceRecord.findMany({
      where: { 
        date: { in: dates }
      },
      select: { memberId: true, date: true, session: true }
    })
    
    // Lookup: "memberId|date|session"
    const existingSet = new Set(existingRecords.map(r => `${r.memberId}|${r.date}|${r.session}`))

    const toCreate = []

    for (const m of members) {
      // Member creation date in YYYY-MM-DD
      const memberCreatedDate = getLocalDateString(m.createdAt)
      
      for (const d of dates) {
        // Skip if date is before member joined
        if (d < memberCreatedDate) continue
        
        // Skip weekends
        const dow = getDayOfWeekFromDateString(d)
        if (dow === 0 || dow === 6) continue
        
        // Skip holidays for this room
        if (holidaySet.has(`${m.roomId}|${d}`) || holidaySet.has(`global|${d}`)) continue
        
        const isToday = d === today
        
        const sessionsToCheck = isToday ? closedToday : ['morning', 'afternoon']
        
        for (const sess of sessionsToCheck) {
          const key = `${m.id}|${d}|${sess}`
          if (!existingSet.has(key)) {
            toCreate.push({
              memberId: m.id,
              date: d,
              session: sess,
              status: 'absent',
              scanTime: null,
              markedBy: 'System (Auto)'
            })
            // Add to set to prevent duplicates if logic somehow repeats
            existingSet.add(key)
          }
        }
      }
    }

    if (toCreate.length > 0) {
      // Batch insert with max 1000 records at a time
      const batchSize = 1000
      let totalCreated = 0
      
      for (let i = 0; i < toCreate.length; i += batchSize) {
        const batch = toCreate.slice(i, i + batchSize)
        const res = await prisma.attendanceRecord.createMany({
          data: batch,
          skipDuplicates: true
        })
        totalCreated += res.count
      }
      
      const duration = Date.now() - startTime
      logger.info(`[AutoAbsence] Created ${totalCreated} missing absent records in ${duration}ms`)
    } else {
      const duration = Date.now() - startTime
      logger.info(`[AutoAbsence] No missing records found. Completed in ${duration}ms`)
    }
  } catch (e) {
    const duration = Date.now() - startTime
    logger.error(`[AutoAbsence] Error after ${duration}ms: ${e.message}`, { stack: e.stack })
  }
}
