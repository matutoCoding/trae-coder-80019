import db from '../db'
import { generateId, now, isTimeOverlap, isTimeAdjacent, diffHours } from '../utils'
import type { Booking, Vehicle } from '../types'
import { VehicleService } from './VehicleService'

export class BookingService {
  static create(data: Omit<Booking, 'id' | 'isMerged' | 'mergedFromIds' | 'createdAt' | 'updatedAt'> & { autoMerge?: boolean }): Booking {
    const { autoMerge = true, ...bookingData } = data as any

    const startMs = new Date(bookingData.startTime).getTime()
    const endMs = new Date(bookingData.endTime).getTime()
    if (endMs <= startMs) {
      throw new Error('结束时间必须晚于开始时间')
    }

    const existingBookings = this.getByStationAndTimeRange(
      bookingData.stationId,
      bookingData.startTime,
      bookingData.endTime
    ).filter(b => b.status !== 'cancelled')

    if (existingBookings.length > 0) {
      throw new Error('该时段工位已被占用')
    }

    const id = generateId()
    const createdAt = now()
    const updatedAt = createdAt

    const stmt = db.prepare(`
      INSERT INTO bookings (id, station_id, vehicle_id, start_time, end_time, status, service_type, mechanic, remarks, is_merged, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `)
    stmt.run(
      id,
      bookingData.stationId,
      bookingData.vehicleId,
      bookingData.startTime,
      bookingData.endTime,
      bookingData.status || 'scheduled',
      bookingData.serviceType,
      bookingData.mechanic,
      bookingData.remarks,
      createdAt,
      updatedAt
    )

    const newBooking = this.getById(id)!

    if (autoMerge) {
      return this.tryMergeAdjacentBookings(newBooking)
    }

    return newBooking
  }

  static tryMergeAdjacentBookings(booking: Booking): Booking {
    const sameVehicleBookings = this.list({
      stationId: booking.stationId,
      vehicleId: booking.vehicleId,
      status: 'scheduled'
    }).filter(b => b.id !== booking.id && b.status !== 'cancelled')

    const mergeChain: Booking[] = [booking]
    let changed = true

    while (changed) {
      changed = false
      const chainStart = mergeChain[0].startTime
      const chainEnd = mergeChain[mergeChain.length - 1].endTime

      for (const b of sameVehicleBookings) {
        if (mergeChain.find(m => m.id === b.id)) continue

        if (isTimeAdjacent(chainEnd, b.startTime)) {
          mergeChain.push(b)
          changed = true
        } else if (isTimeAdjacent(b.endTime, chainStart)) {
          mergeChain.unshift(b)
          changed = true
        }
      }
    }

    if (mergeChain.length > 1) {
      const sortedBookings = [...mergeChain].sort((a, b) =>
        new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
      )
      return this.mergeBookings(sortedBookings.map(b => b.id))
    }

    return booking
  }

  static mergeBookings(bookingIds: string[]): Booking {
    if (bookingIds.length < 2) {
      throw new Error('至少需要两个预约才能合并')
    }

    const bookings = bookingIds.map(id => this.getById(id)).filter(Boolean) as Booking[]

    if (bookings.length !== bookingIds.length) {
      throw new Error('部分预约不存在')
    }

    const stationId = bookings[0].stationId
    const vehicleId = bookings[0].vehicleId
    const status = bookings[0].status

    for (const b of bookings) {
      if (b.stationId !== stationId) throw new Error('合并的预约必须在同一工位')
      if (b.vehicleId !== vehicleId) throw new Error('合并的预约必须是同一车辆')
      if (b.status !== status) throw new Error('合并的预约状态必须一致')
      if (b.status === 'cancelled') throw new Error('已取消的预约不能合并')
    }

    const sortedBookings = bookings.sort((a, b) =>
      new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
    )

    for (let i = 0; i < sortedBookings.length - 1; i++) {
      if (!isTimeAdjacent(sortedBookings[i].endTime, sortedBookings[i + 1].startTime)) {
        throw new Error('预约时段不相邻，无法合并')
      }
    }

    const startTime = sortedBookings[0].startTime
    const endTime = sortedBookings[sortedBookings.length - 1].endTime
    const mergedId = generateId()
    const createdAt = now()

    const tx = db.transaction(() => {
      for (const b of bookings) {
        db.prepare('DELETE FROM bookings WHERE id = ?').run(b.id)
      }

      const stmt = db.prepare(`
        INSERT INTO bookings (id, station_id, vehicle_id, start_time, end_time, status, service_type, mechanic, remarks, is_merged, merged_from_ids, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?)
      `)
      stmt.run(
        mergedId,
        stationId,
        vehicleId,
        startTime,
        endTime,
        status,
        sortedBookings[0].serviceType,
        sortedBookings[0].mechanic,
        sortedBookings.map(b => b.remarks).filter(Boolean).join('; '),
        JSON.stringify(bookingIds),
        createdAt,
        createdAt
      )
    })

    tx()

    return this.getById(mergedId)!
  }

  static splitBooking(bookingId: string, splitTime: string): [Booking, Booking] {
    const booking = this.getById(bookingId)
    if (!booking) {
      throw new Error('预约不存在')
    }

    if (booking.status === 'cancelled') {
      throw new Error('已取消的预约不能拆分')
    }

    const splitMs = new Date(splitTime).getTime()
    const startMs = new Date(booking.startTime).getTime()
    const endMs = new Date(booking.endTime).getTime()

    if (splitMs <= startMs || splitMs >= endMs) {
      throw new Error('拆分时间必须在预约时段内')
    }

    const tx = db.transaction(() => {
      db.prepare('DELETE FROM bookings WHERE id = ?').run(bookingId)

      const firstId = generateId()
      const secondId = generateId()
      const createdAt = now()

      const stmt = db.prepare(`
        INSERT INTO bookings (id, station_id, vehicle_id, start_time, end_time, status, service_type, mechanic, remarks, is_merged, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      `)

      stmt.run(
        firstId,
        booking.stationId,
        booking.vehicleId,
        booking.startTime,
        splitTime,
        booking.status,
        booking.serviceType,
        booking.mechanic,
        booking.remarks ? `${booking.remarks} (拆分前半段)` : '拆分前半段',
        createdAt,
        createdAt
      )

      stmt.run(
        secondId,
        booking.stationId,
        booking.vehicleId,
        splitTime,
        booking.endTime,
        booking.status,
        booking.serviceType,
        booking.mechanic,
        booking.remarks ? `${booking.remarks} (拆分后半段)` : '拆分后半段',
        createdAt,
        createdAt
      )

      return [this.getById(firstId)!, this.getById(secondId)!]
    })

    return tx()
  }

  static update(id: string, data: Partial<Omit<Booking, 'id' | 'createdAt' | 'updatedAt' | 'isMerged' | 'mergedFromIds'>>): Booking {
    const existing = this.getById(id)
    if (!existing) {
      throw new Error('预约不存在')
    }

    const newStationId = data.stationId !== undefined ? data.stationId : existing.stationId
    const newStart = data.startTime || existing.startTime
    const newEnd = data.endTime || existing.endTime

    const startMs = new Date(newStart).getTime()
    const endMs = new Date(newEnd).getTime()
    if (endMs <= startMs) {
      throw new Error('结束时间必须晚于开始时间')
    }

    if (data.startTime || data.endTime || data.stationId) {
      const overlapping = this.getByStationAndTimeRange(newStationId, newStart, newEnd)
        .filter(b => b.id !== id && b.status !== 'cancelled')

      if (overlapping.length > 0) {
        throw new Error('目标工位该时段已被占用')
      }
    }

    const fields: string[] = []
    const values: any[] = []

    if (data.stationId !== undefined) { fields.push('station_id = ?'); values.push(data.stationId) }
    if (data.vehicleId !== undefined) { fields.push('vehicle_id = ?'); values.push(data.vehicleId) }
    if (data.startTime !== undefined) { fields.push('start_time = ?'); values.push(data.startTime) }
    if (data.endTime !== undefined) { fields.push('end_time = ?'); values.push(data.endTime) }
    if (data.status !== undefined) { fields.push('status = ?'); values.push(data.status) }
    if (data.serviceType !== undefined) { fields.push('service_type = ?'); values.push(data.serviceType) }
    if (data.mechanic !== undefined) { fields.push('mechanic = ?'); values.push(data.mechanic) }
    if (data.remarks !== undefined) { fields.push('remarks = ?'); values.push(data.remarks) }

    fields.push('updated_at = ?')
    values.push(now(), id)

    const stmt = db.prepare(`UPDATE bookings SET ${fields.join(', ')} WHERE id = ?`)
    stmt.run(...values)

    return this.getById(id)!
  }

  static delete(id: string): boolean {
    const stmt = db.prepare('DELETE FROM bookings WHERE id = ?')
    const result = stmt.run(id)
    return result.changes > 0
  }

  static getById(id: string): Booking | null {
    const stmt = db.prepare('SELECT * FROM bookings WHERE id = ?')
    const row = stmt.get(id) as any
    return row ? this.rowToBooking(row) : null
  }

  static getByStationAndTimeRange(stationId: string, startTime: string, endTime: string): Booking[] {
    const stmt = db.prepare(`
      SELECT * FROM bookings
      WHERE station_id = ?
        AND start_time < ?
        AND end_time > ?
        AND status != 'cancelled'
    `)
    const rows = stmt.all(stationId, endTime, startTime) as any[]
    return rows.map(this.rowToBooking)
  }

  static list(filters?: {
    stationId?: string
    vehicleId?: string
    status?: string
    startDate?: string
    endDate?: string
  }): Booking[] {
    let sql = 'SELECT * FROM bookings WHERE 1=1'
    const params: any[] = []

    if (filters?.stationId) { sql += ' AND station_id = ?'; params.push(filters.stationId) }
    if (filters?.vehicleId) { sql += ' AND vehicle_id = ?'; params.push(filters.vehicleId) }
    if (filters?.status) { sql += ' AND status = ?'; params.push(filters.status) }
    if (filters?.startDate) { sql += ' AND start_time >= ?'; params.push(filters.startDate) }
    if (filters?.endDate) { sql += ' AND end_time <= ?'; params.push(filters.endDate) }

    sql += ' ORDER BY start_time DESC'

    const stmt = db.prepare(sql)
    const rows = stmt.all(...params) as any[]
    return rows.map(this.rowToBooking)
  }

  static getDetailWithVehicle(id: string): (Booking & { vehicle: Vehicle }) | null {
    const booking = this.getById(id)
    if (!booking) return null

    const vehicle = VehicleService.getById(booking.vehicleId)
    if (!vehicle) return null

    return { ...booking, vehicle }
  }

  static calculateHours(booking: Booking): number {
    return diffHours(booking.startTime, booking.endTime)
  }

  private static rowToBooking(row: any): Booking {
    return {
      id: row.id,
      stationId: row.station_id,
      vehicleId: row.vehicle_id,
      startTime: row.start_time,
      endTime: row.end_time,
      status: row.status,
      serviceType: row.service_type,
      mechanic: row.mechanic,
      remarks: row.remarks,
      isMerged: row.is_merged === 1,
      mergedFromIds: row.merged_from_ids ? JSON.parse(row.merged_from_ids) : undefined,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }
  }
}
