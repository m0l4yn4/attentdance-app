const APP_TIME_ZONE = process.env.APP_TIME_ZONE || 'Asia/Bangkok'

const dateTimeFormatter = new Intl.DateTimeFormat('en-US', {
  timeZone: APP_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  weekday: 'short',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})

const weekdayMap = {
  Sun: 0,
  Mon: 1,
  Tue: 2,
  Wed: 3,
  Thu: 4,
  Fri: 5,
  Sat: 6,
}

function getLocalParts(date = new Date()) {
  return Object.fromEntries(
    dateTimeFormatter
      .formatToParts(date)
      .filter(part => part.type !== 'literal')
      .map(part => [part.type, part.value])
  )
}

function pad(value) {
  return String(value).padStart(2, '0')
}

export function getLocalDateString(date = new Date()) {
  const parts = getLocalParts(date)
  return `${parts.year}-${parts.month}-${parts.day}`
}

export function getLocalMinutes(date = new Date()) {
  const parts = getLocalParts(date)
  const hour = Number(parts.hour) % 24
  return hour * 60 + Number(parts.minute)
}

export function getLocalTimeString(date = new Date()) {
  const parts = getLocalParts(date)
  return `${pad(Number(parts.hour) % 24)}:${parts.minute}`
}

export function getDayOfWeekFromDateString(dateString) {
  const [year, month, day] = dateString.split('-').map(Number)
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay()
}

export function formatDateParts(year, month, day) {
  return `${year}-${pad(month)}-${pad(day)}`
}

export function parseDateInput(value, fallbackDate = new Date()) {
  const fallback = getLocalDateString(fallbackDate)
  const source = value || fallback
  const [year, month, day = '01'] = source.split('-').map(Number)
  return { year, month, day }
}
