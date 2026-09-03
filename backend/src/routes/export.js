import { Router } from 'express'
import prisma from '../lib/prisma.js'
import { verifyToken, requireAdmin } from '../middleware/auth.js'
import ExcelJS from 'exceljs'
import { formatDateParts, parseDateInput } from '../utils/date.js'

const router = Router()

// Status Symbol Map (Clean text without emojis)
const SM = {
  present: 'P',
  late: 'L',
  absent: 'A',
  excused: 'E'
}

// Colors (ARGB for ExcelJS)
const COLORS = {
  present: 'FF10B981', // Green
  late: 'FFF59E0B',    // Orange
  absent: 'FFEF4444',   // Red
  excused: 'FF3B82F6',  // Blue
  text: 'FF1E293B',
  headerBg: 'FFF1F5F9'
}

/**
 * Helper to add a worksheet with attendance data
 */
function addAttendanceSheet(workbook, sheetName, title, dateRangeStr, targetDays, members, recMap, roomName) {
  const sheet = workbook.addWorksheet(sheetName)
  const FONT = { name: 'Phetsarath OT', size: 11 }

  // Title Rows
  sheet.addRow([title]).font = { ...FONT, bold: true, size: 14 }
  sheet.addRow([`ຊ່ວງເວລາ: ${dateRangeStr}`]).font = FONT
  sheet.addRow([`ຫ້ອງ: ${roomName || '-'}`]).font = FONT
  sheet.addRow([])

  // Header Rows (5 & 6)
  const row5Data = ['ລະຫັດ', 'ຊື່']
  const row6Data = ['', '']
  
  targetDays.forEach(d => {
    const [y, m, day] = d.split('-')
    row5Data.push(`${day}/${m}`, '') // Date merged across 2 columns
    row6Data.push('ເຊົ້າ', 'ສວາຍ')
  })
  
  row5Data.push('ຂາດ', 'ຊ້າ', 'ລາ')
  row6Data.push('', '', '')

  const row5 = sheet.addRow(row5Data)
  const row6 = sheet.addRow(row6Data)
  
  row5.font = { ...FONT, bold: true }
  row6.font = { ...FONT, bold: true }

  // Merge Cells for Headers
  sheet.mergeCells('A5:A6') // ID
  sheet.mergeCells('B5:B6') // Name
  
  let currentCol = 3
  targetDays.forEach(() => {
    sheet.mergeCells(5, currentCol, 5, currentCol + 1) // Date header
    currentCol += 2
  })
  
  sheet.mergeCells(5, currentCol, 6, currentCol)     // Absent
  sheet.mergeCells(5, currentCol + 1, 6, currentCol + 1) // Late
  sheet.mergeCells(5, currentCol + 2, 6, currentCol + 2) // Excused

  // Style Header Rows
  const headerRows = [row5, row6]
  headerRows.forEach(row => {
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }
      cell.alignment = { vertical: 'middle', horizontal: 'center' }
      cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.headerBg } }
    })
  })

  // Freeze Headers (Row 6) and First 2 Columns
  sheet.views = [{ state: 'frozen', xSplit: 2, ySplit: 6 }]

  // Data Rows
  members.forEach(m => {
    const rowData = [m.studentId, m.name]
    let absCount = 0, lateCount = 0, excCount = 0

    targetDays.forEach(d => {
      const mStat = recMap.get(`${m.id}|${d}|morning`)
      const aStat = recMap.get(`${m.id}|${d}|afternoon`)
      
      rowData.push(mStat ? SM[mStat] : '·')
      rowData.push(aStat ? SM[aStat] : '·')

      if (mStat === 'absent') absCount++
      else if (mStat === 'late') lateCount++
      else if (mStat === 'excused') excCount++
      
      if (aStat === 'absent') absCount++
      else if (aStat === 'late') lateCount++
      else if (aStat === 'excused') excCount++
    })

    rowData.push(absCount, lateCount, excCount)
    const row = sheet.addRow(rowData)
    row.font = FONT
    
    row.eachCell((cell, colNumber) => {
      cell.border = { top: { style: 'thin' }, left: { style: 'thin' }, bottom: { style: 'thin' }, right: { style: 'thin' } }
      cell.alignment = { vertical: 'middle', horizontal: 'center' }
      
      if (colNumber <= 2) {
        cell.alignment = { vertical: 'middle', horizontal: 'left' }
      }

      const val = cell.value
      if (val === SM.present) cell.font = { ...FONT, color: { argb: COLORS.present }, bold: true }
      if (val === SM.absent) cell.font = { ...FONT, color: { argb: COLORS.absent }, bold: true }
      if (val === SM.late) cell.font = { ...FONT, color: { argb: COLORS.late }, bold: true }
      if (val === SM.excused) cell.font = { ...FONT, color: { argb: COLORS.excused }, bold: true }
      
      // Summary columns styling
      const summaryStartCol = 3 + (targetDays.length * 2)
      if (colNumber >= summaryStartCol) {
        cell.font = { ...FONT, bold: true }
        if (colNumber === summaryStartCol) cell.font.color = { argb: COLORS.absent }
        if (colNumber === summaryStartCol + 1) cell.font.color = { argb: COLORS.late }
        if (colNumber === summaryStartCol + 2) cell.font.color = { argb: COLORS.excused }
      }
    })
  })

  // Set column widths
  sheet.getColumn(1).width = 12
  sheet.getColumn(2).width = 25
  const totalCols = 2 + (targetDays.length * 2) + 3
  for (let i = 3; i <= totalCols; i++) {
    const isSummary = i > 2 + (targetDays.length * 2)
    sheet.getColumn(i).width = isSummary ? 10 : 8
  }
}

// GET /api/export/attendance?type=week|month&date=2025-03-01
router.get('/attendance', verifyToken, requireAdmin, async (req, res) => {
  try {
    const { type = 'month', date } = req.query
    const base = parseDateInput(date)
    console.log(`[Export] Start: type=${type}, date=${date}, roomId=${req.user.roomId}`)
  
  let targetDays = []
  let startStr, endStr

  if (type === 'week') {
    // Monday to Sunday logic
    const baseDate = new Date(Date.UTC(base.year, base.month - 1, base.day))
    const day = baseDate.getUTCDay()
    const diff = day === 0 ? -6 : 1 - day
    const mon = new Date(baseDate)
    mon.setUTCDate(baseDate.getUTCDate() + diff)
    
    for (let i = 0; i < 7; i++) {
      const d = new Date(mon)
      d.setUTCDate(mon.getUTCDate() + i)
      targetDays.push(formatDateParts(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate()))
    }
    startStr = targetDays[0]
    endStr = targetDays[6]
  } else {
    // Month logic (Exclude Sat/Sun)
    const lastDay = new Date(Date.UTC(base.year, base.month, 0)).getUTCDate()
    for (let i = 1; i <= lastDay; i++) {
      const d = new Date(Date.UTC(base.year, base.month - 1, i))
      const day = d.getUTCDay()
      if (day !== 0 && day !== 6) {
        targetDays.push(formatDateParts(base.year, base.month, i))
      }
    }
    startStr = formatDateParts(base.year, base.month, 1)
    endStr = formatDateParts(base.year, base.month, lastDay)
  }

  const members = await prisma.member.findMany({
    where: { roomId: req.user.roomId, status: 'approved' },
    orderBy: { studentId: 'asc' }
  })
  console.log(`[Export] Members found: ${members.length}`)

  const records = await prisma.attendanceRecord.findMany({
    where: {
      memberId: { in: members.map(m => m.id) },
      date: { gte: startStr, lte: endStr }
    }
  })
  console.log(`[Export] Records found: ${records.length}`)

  // Build lookup map
  const recMap = new Map()
  records.forEach(r => recMap.set(`${r.memberId}|${r.date}|${r.session}`, r.status))

  // Build Excel
  const workbook = new ExcelJS.Workbook()
  
  if (type === 'week') {
    addAttendanceSheet(
      workbook, 
      'Attendance', 
      'ລາຍງານການມາຮຽນ ປະຈຳອາທິດ', 
      `${startStr} ຫາ ${endStr}`, 
      targetDays, 
      members, 
      recMap, 
      req.user.roomName
    )
  } else {
    // Monthly split into 4 weeks
    const weeks = [
      { name: 'Week 1', start: 1, end: 7 },
      { name: 'Week 2', start: 8, end: 14 },
      { name: 'Week 3', start: 15, end: 21 },
      { name: 'Week 4', start: 22, end: 31 }
    ]

    weeks.forEach(w => {
      const weekDays = targetDays.filter(d => {
        const dayNum = parseInt(d.split('-')[2])
        return dayNum >= w.start && dayNum <= w.end
      })

      if (weekDays.length > 0) {
        const wStart = weekDays[0]
        const wEnd = weekDays[weekDays.length - 1]
        addAttendanceSheet(
          workbook, 
          w.name, 
          'ລາຍງານການມາຮຽນ ປະຈຳເດືອນ (ລາຍອາທິດ)', 
          `${wStart} ຫາ ${wEnd}`, 
          weekDays, 
          members, 
          recMap, 
          req.user.roomName
        )
      }
    })
  }

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
  res.setHeader('Content-Disposition', `attachment; filename="attendance_${type}_${startStr}.xlsx"`)

  await workbook.xlsx.write(res)
  res.end()
  } catch (e) {
    console.error('[Export] Error:', e)
    if (!res.headersSent) {
      res.status(500).json({ error: 'Failed to generate export' })
    }
  }
})

export default router
