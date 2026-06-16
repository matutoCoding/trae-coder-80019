import { v4 as uuidv4 } from 'uuid'
import dayjs from 'dayjs'

export function generateId(): string {
  return uuidv4()
}

export function now(): string {
  return dayjs().format('YYYY-MM-DD HH:mm:ss')
}

export function formatDate(date: string | Date, format = 'YYYY-MM-DD HH:mm:ss'): string {
  return dayjs(date).format(format)
}

export function diffHours(start: string | Date, end: string | Date): number {
  const startMs = dayjs(start).valueOf()
  const endMs = dayjs(end).valueOf()
  return Math.max(0, (endMs - startMs) / (1000 * 60 * 60))
}

export function isTimeOverlap(
  start1: string | Date,
  end1: string | Date,
  start2: string | Date,
  end2: string | Date
): boolean {
  const s1 = dayjs(start1).valueOf()
  const e1 = dayjs(end1).valueOf()
  const s2 = dayjs(start2).valueOf()
  const e2 = dayjs(end2).valueOf()
  return s1 < e2 && s2 < e1
}

export function isTimeAdjacent(
  end1: string | Date,
  start2: string | Date,
  toleranceMinutes: number = 5
): boolean {
  const e1 = dayjs(end1).valueOf()
  const s2 = dayjs(start2).valueOf()
  const diff = s2 - e1
  return diff >= 0 && diff <= toleranceMinutes * 60 * 1000
}
