import { getDayOfWeekFromDateString, getLocalDateString } from './date.js'

const WEEKEND_REASONS = {
  0: 'ວັນອາທິດ - ປິດການເຊັກຊື່',
  6: 'ວັນເສົາ - ປິດການເຊັກຊື່',
}

export async function getAttendanceBlock(prisma, roomId, date = getLocalDateString()) {
  const day = getDayOfWeekFromDateString(date)
  const isWeekend = day === 0 || day === 6

  if (isWeekend) {
    return {
      blocked: true,
      isWeekend: true,
      isHoliday: false,
      holiday: null,
      reason: WEEKEND_REASONS[day],
    }
  }

  const holiday = await prisma.holiday.findFirst({
    where: {
      date,
      OR: [
        { roomId },
        { isGlobal: true }
      ]
    }
  })

  if (holiday) {
    return {
      blocked: true,
      isWeekend: false,
      isHoliday: true,
      holiday,
      reason: holiday.name
        ? `ວັນຫຍຸດ: ${holiday.name} - ປິດການເຊັກຊື່`
        : 'ວັນຫຍຸດ - ປິດການເຊັກຊື່',
    }
  }

  return {
    blocked: false,
    isWeekend: false,
    isHoliday: false,
    holiday: null,
    reason: '',
  }
}
