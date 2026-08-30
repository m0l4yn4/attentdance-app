import { describe, it, expect } from 'vitest'
import { toLocalDateString, toLocalMonthString, formatRelativeDate } from '../date.js'

describe('Date Utilities', () => {
  describe('toLocalDateString', () => {
    it('should format date to YYYY-MM-DD format', () => {
      const date = new Date('2024-01-15')
      const result = toLocalDateString(date)
      expect(result).toBe('2024-01-15')
    })

    it('should use current date when no date provided', () => {
      const result = toLocalDateString()
      const today = new Date()
      const expected = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`
      expect(result).toBe(expected)
    })

    it('should pad single digit months and days', () => {
      const date = new Date('2024-01-05')
      const result = toLocalDateString(date)
      expect(result).toBe('2024-01-05')
    })
  })

  describe('toLocalMonthString', () => {
    it('should format date to YYYY-MM format', () => {
      const date = new Date('2024-01-15')
      const result = toLocalMonthString(date)
      expect(result).toBe('2024-01')
    })

    it('should use current date when no date provided', () => {
      const result = toLocalMonthString()
      const today = new Date()
      const expected = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}`
      expect(result).toBe(expected)
    })
  })

  describe('formatRelativeDate', () => {
    it('should return "ມື້ນີ້" for today', () => {
      const today = toLocalDateString()
      const result = formatRelativeDate(today)
      expect(result).toBe('ມື້ນີ້')
    })

    it('should return "ມື້ວານນີ້" for yesterday', () => {
      const yesterday = new Date()
      yesterday.setDate(yesterday.getDate() - 1)
      const yesterdayString = toLocalDateString(yesterday)
      const result = formatRelativeDate(yesterdayString)
      expect(result).toBe('ມື້ວານນີ້')
    })

    it('should return original date string for other dates', () => {
      const otherDate = '2024-01-15'
      const result = formatRelativeDate(otherDate)
      expect(result).toBe('2024-01-15')
    })

    it('should return empty string for null/undefined', () => {
      expect(formatRelativeDate(null)).toBe('')
      expect(formatRelativeDate(undefined)).toBe('')
      expect(formatRelativeDate('')).toBe('')
    })
  })
})
