import db from '../db'
import { generateId, now } from '../utils'
import type { Vehicle } from '../types'

export class VehicleService {
  static create(data: Omit<Vehicle, 'id' | 'createdAt' | 'updatedAt'>): Vehicle {
    const id = generateId()
    const createdAt = now()
    const updatedAt = createdAt

    const stmt = db.prepare(`
      INSERT INTO vehicles (id, plate_number, brand, model, color, owner_name, owner_phone, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    stmt.run(id, data.plateNumber, data.brand, data.model, data.color, data.ownerName, data.ownerPhone, createdAt, updatedAt)

    return this.getById(id)!
  }

  static update(id: string, data: Partial<Omit<Vehicle, 'id' | 'createdAt' | 'updatedAt'>>): Vehicle {
    const fields: string[] = []
    const values: any[] = []

    if (data.plateNumber !== undefined) { fields.push('plate_number = ?'); values.push(data.plateNumber) }
    if (data.brand !== undefined) { fields.push('brand = ?'); values.push(data.brand) }
    if (data.model !== undefined) { fields.push('model = ?'); values.push(data.model) }
    if (data.color !== undefined) { fields.push('color = ?'); values.push(data.color) }
    if (data.ownerName !== undefined) { fields.push('owner_name = ?'); values.push(data.ownerName) }
    if (data.ownerPhone !== undefined) { fields.push('owner_phone = ?'); values.push(data.ownerPhone) }

    fields.push('updated_at = ?')
    values.push(now(), id)

    const stmt = db.prepare(`UPDATE vehicles SET ${fields.join(', ')} WHERE id = ?`)
    stmt.run(...values)

    return this.getById(id)!
  }

  static delete(id: string): boolean {
    const stmt = db.prepare('DELETE FROM vehicles WHERE id = ?')
    const result = stmt.run(id)
    return result.changes > 0
  }

  static getById(id: string): Vehicle | null {
    const stmt = db.prepare('SELECT * FROM vehicles WHERE id = ?')
    const row = stmt.get(id) as any
    return row ? this.rowToVehicle(row) : null
  }

  static getByPlateNumber(plateNumber: string): Vehicle | null {
    const stmt = db.prepare('SELECT * FROM vehicles WHERE plate_number = ?')
    const row = stmt.get(plateNumber) as any
    return row ? this.rowToVehicle(row) : null
  }

  static list(keyword?: string): Vehicle[] {
    let sql = 'SELECT * FROM vehicles WHERE 1=1'
    const params: any[] = []

    if (keyword) {
      sql += ' AND (plate_number LIKE ? OR owner_name LIKE ? OR owner_phone LIKE ?)'
      const like = `%${keyword}%`
      params.push(like, like, like)
    }

    sql += ' ORDER BY created_at DESC'

    const stmt = db.prepare(sql)
    const rows = stmt.all(...params) as any[]
    return rows.map(this.rowToVehicle)
  }

  private static rowToVehicle(row: any): Vehicle {
    return {
      id: row.id,
      plateNumber: row.plate_number,
      brand: row.brand,
      model: row.model,
      color: row.color,
      ownerName: row.owner_name,
      ownerPhone: row.owner_phone,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }
  }
}
