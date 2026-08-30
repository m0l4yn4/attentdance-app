function pad(value) {
  return String(value).padStart(2, '0')
}

export function toLocalDateString(date = new Date()) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export function toLocalMonthString(date = new Date()) {
  return toLocalDateString(date).slice(0, 7)
}

export function formatRelativeDate(dateString) {
  if (!dateString) return ''
  const today = new Date()
  const yesterday = new Date(today)
  yesterday.setDate(yesterday.getDate() - 1)
  
  if (dateString === toLocalDateString(today)) return 'ມື້ນີ້'
  if (dateString === toLocalDateString(yesterday)) return 'ມື້ວານນີ້'
  
  return dateString
}

