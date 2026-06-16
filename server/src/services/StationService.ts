import db from '../db'
import { generateId, now } from '../utils'
import type { Station } from '../types'

export class StationService {
  static create(data: Omit<Station, 'id' | 'createdAt' | 'updatedAt'>): Station {
    const id = generateId()
    const createdAt = now()
    const updatedAt = createdAt

    const stmt = db.prepare(`
      INSERT INTO stations (id, name, type, status, hourly_rate, description, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `)
    stmt.run(id, data.name, data.type, data.status, data.hourlyRate, data.description, createdAt, updatedAt)

    return this.getById(id)!
  }

  static update(id: string, data: Partial<Omit<Station, 'id' | 'createdAt' | 'updatedAt'>>): Station {
    const fields: string[] = []
    const values: any[] = []

    if (data.name !== undefined) { fields.push('name = ?'); values.push(data.name) }
    if (data.type !== undefined) { fields.push('type = ?'); values.push(data.type) }
    if (data.status !== undefined) { fields.push('status = ?'); values.push(data.status) }
    if (data.hourlyRate !== undefined) { fields.push('hourly_rate = ?'); values.push(data.hourlyRate) }
    if (data.description !== undefined) { fields.push('description = ?'); values.push(data.description) }

    fields.push('updated_at = ?')
    values.push(now(), id)

    const stmt = db.prepare(`UPDATE stations SET ${fields.join(', ')} WHERE id = ?`)
    stmt.run(...values)

    return this.getById(id)!
  }

  static delete(id: string): boolean {
    const stmt = db.prepare('DELETE FROM stations WHERE id = ?')
    const result = stmt.run(id)
    return result.changes > 0
  }

  static getById(id: string): Station | null {
    const stmt = db.prepare('SELECT * FROM stations WHERE id = ?')
    const row = stmt.get(id) as any
    return row ? this.rowToStation(row) : null
  }

  static list(filters?: { type?: string; status?: string }): Station[] {
    let sql = 'SELECT * FROM stations WHERE 1=1'
    const params: any[] = []

    if (filters?.type) { sql += ' AND type = ?'; params.push(filters.type) }
    if (filters?.status) { sql += ' AND status = ?'; params.push(filters.status) }

    sql += ' ORDER BY name ASC'

    const stmt = db.prepare(sql)
    const rows = stmt.all(...params) as any[]
    return rows.map(this.rowToStation)
  }

  private static rowToStation(row: any): Station {
    return {
      id: row.id,
      name: row.name,
      type: row.type,
      status: row.status,
      hourlyRate: row.hourly_rate,
      description: row.description,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    }
  }
}
