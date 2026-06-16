import db from '../db'
import { generateId, now, diffHours } from '../utils'
import type { Settlement, Booking, Station } from '../types'
import { BookingService } from './BookingService'
import { StationService } from './StationService'

export class SettlementService {
  static createFromBooking(bookingId: string, materialCost?: number): Settlement {
    const booking = BookingService.getById(bookingId)
    if (!booking) {
      throw new Error('预约不存在')
    }

    const existing = this.getByBookingId(bookingId)
    if (existing) {
      throw new Error('该预约已生成结算单')
    }

    const station = StationService.getById(booking.stationId)
    if (!station) {
      throw new Error('工位不存在')
    }

    const totalHours = Math.max(0.5, Math.ceil(diffHours(booking.startTime, booking.endTime) * 2) / 2)
    const hourlyRate = station.hourlyRate
    const laborCost = totalHours * hourlyRate
    const totalAmount = laborCost + (materialCost || 0)

    const id = generateId()
    const createdAt = now()

    const stmt = db.prepare(`
      INSERT INTO settlements (
        id, booking_id, station_id, vehicle_id, start_time, end_time,
        total_hours, hourly_rate, labor_cost, material_cost, total_amount,
        status, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'unsettled', ?)
    `)
    stmt.run(
      id,
      bookingId,
      booking.stationId,
      booking.vehicleId,
      booking.startTime,
      booking.endTime,
      totalHours,
      hourlyRate,
      laborCost,
      materialCost || 0,
      totalAmount,
      createdAt
    )

    return this.getById(id)!
  }

  static settle(id: string, settledBy: string): Settlement {
    const settlement = this.getById(id)
    if (!settlement) {
      throw new Error('结算单不存在')
    }

    if (settlement.status === 'settled') {
      throw new Error('该结算单已结算')
    }

    const stmt = db.prepare(`
      UPDATE settlements
      SET status = 'settled', settled_at = ?, settled_by = ?
      WHERE id = ?
    `)
    stmt.run(now(), settledBy, id)

    return this.getById(id)!
  }

  static update(id: string, data: Partial<Omit<Settlement, 'id' | 'bookingId' | 'stationId' | 'vehicleId' | 'startTime' | 'endTime' | 'createdAt'>>): Settlement {
    const existing = this.getById(id)
    if (!existing) {
      throw new Error('结算单不存在')
    }

    const fields: string[] = []
    const values: any[] = []

    if (data.totalHours !== undefined) { fields.push('total_hours = ?'); values.push(data.totalHours) }
    if (data.hourlyRate !== undefined) { fields.push('hourly_rate = ?'); values.push(data.hourlyRate) }
    if (data.laborCost !== undefined) { fields.push('labor_cost = ?'); values.push(data.laborCost) }
    if (data.materialCost !== undefined) { fields.push('material_cost = ?'); values.push(data.materialCost) }
    if (data.totalAmount !== undefined) { fields.push('total_amount = ?'); values.push(data.totalAmount) }

    if (fields.length === 0) {
      return existing
    }

    const stmt = db.prepare(`UPDATE settlements SET ${fields.join(', ')} WHERE id = ?`)
    stmt.run(...values, id)

    return this.getById(id)!
  }

  static getById(id: string): Settlement | null {
    const stmt = db.prepare('SELECT * FROM settlements WHERE id = ?')
    const row = stmt.get(id) as any
    return row ? this.rowToSettlement(row) : null
  }

  static getByBookingId(bookingId: string): Settlement | null {
    const stmt = db.prepare('SELECT * FROM settlements WHERE booking_id = ?')
    const row = stmt.get(bookingId) as any
    return row ? this.rowToSettlement(row) : null
  }

  static list(filters?: {
    stationId?: string
    vehicleId?: string
    status?: string
    startDate?: string
    endDate?: string
  }): Settlement[] {
    let sql = 'SELECT * FROM settlements WHERE 1=1'
    const params: any[] = []

    if (filters?.stationId) { sql += ' AND station_id = ?'; params.push(filters.stationId) }
    if (filters?.vehicleId) { sql += ' AND vehicle_id = ?'; params.push(filters.vehicleId) }
    if (filters?.status) { sql += ' AND status = ?'; params.push(filters.status) }
    if (filters?.startDate) { sql += ' AND start_time >= ?'; params.push(filters.startDate) }
    if (filters?.endDate) { sql += ' AND end_time <= ?'; params.push(filters.endDate) }

    sql += ' ORDER BY created_at DESC'

    const stmt = db.prepare(sql)
    const rows = stmt.all(...params) as any[]
    return rows.map(this.rowToSettlement)
  }

  static getStats(filters?: {
    startDate?: string
    endDate?: string
  }): {
    totalCount: number
    settledCount: number
    unsettledCount: number
    totalLaborCost: number
    totalMaterialCost: number
    totalAmount: number
    totalHours: number
  } {
    let sql = 'SELECT * FROM settlements WHERE 1=1'
    const params: any[] = []

    if (filters?.startDate) { sql += ' AND start_time >= ?'; params.push(filters.startDate) }
    if (filters?.endDate) { sql += ' AND end_time <= ?'; params.push(filters.endDate) }

    const stmt = db.prepare(sql)
    const rows = stmt.all(...params) as any[]

    const stats = {
      totalCount: rows.length,
      settledCount: 0,
      unsettledCount: 0,
      totalLaborCost: 0,
      totalMaterialCost: 0,
      totalAmount: 0,
      totalHours: 0
    }

    for (const row of rows) {
      if (row.status === 'settled') stats.settledCount++
      if (row.status === 'unsettled') stats.unsettledCount++
      stats.totalLaborCost += row.labor_cost
      stats.totalMaterialCost += row.material_cost || 0
      stats.totalAmount += row.total_amount
      stats.totalHours += row.total_hours
    }

    return stats
  }

  private static rowToSettlement(row: any): Settlement {
    return {
      id: row.id,
      bookingId: row.booking_id,
      stationId: row.station_id,
      vehicleId: row.vehicle_id,
      startTime: row.start_time,
      endTime: row.end_time,
      totalHours: row.total_hours,
      hourlyRate: row.hourly_rate,
      laborCost: row.labor_cost,
      materialCost: row.material_cost,
      totalAmount: row.total_amount,
      status: row.status,
      settledAt: row.settled_at,
      settledBy: row.settled_by,
      createdAt: row.created_at
    }
  }
}
