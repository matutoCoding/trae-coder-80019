import db from '../db'
import { generateId, now } from '../utils'
import type { PlatformTransaction, StoreAccount, ReconciliationRecord } from '../types'

export class PlatformTransactionService {
  static create(data: Omit<PlatformTransaction, 'id'>): PlatformTransaction {
    const id = generateId()

    const stmt = db.prepare(`
      INSERT INTO platform_transactions (id, transaction_no, booking_id, vehicle_id, amount, payment_method, paid_at, status, platform, remark)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    stmt.run(
      id,
      data.transactionNo,
      data.bookingId,
      data.vehicleId,
      data.amount,
      data.paymentMethod,
      data.paidAt,
      data.status || 'success',
      data.platform,
      data.remark
    )

    return this.getById(id)!
  }

  static getById(id: string): PlatformTransaction | null {
    const stmt = db.prepare('SELECT * FROM platform_transactions WHERE id = ?')
    const row = stmt.get(id) as any
    return row ? this.rowToPlatformTx(row) : null
  }

  static getByTransactionNo(transactionNo: string): PlatformTransaction | null {
    const stmt = db.prepare('SELECT * FROM platform_transactions WHERE transaction_no = ?')
    const row = stmt.get(transactionNo) as any
    return row ? this.rowToPlatformTx(row) : null
  }

  static list(filters?: {
    startDate?: string
    endDate?: string
    status?: string
    platform?: string
  }): PlatformTransaction[] {
    let sql = 'SELECT * FROM platform_transactions WHERE 1=1'
    const params: any[] = []

    if (filters?.startDate) { sql += ' AND paid_at >= ?'; params.push(filters.startDate) }
    if (filters?.endDate) { sql += ' AND paid_at <= ?'; params.push(filters.endDate) }
    if (filters?.status) { sql += ' AND status = ?'; params.push(filters.status) }
    if (filters?.platform) { sql += ' AND platform = ?'; params.push(filters.platform) }

    sql += ' ORDER BY paid_at DESC'

    const stmt = db.prepare(sql)
    const rows = stmt.all(...params) as any[]
    return rows.map(this.rowToPlatformTx)
  }

  private static rowToPlatformTx(row: any): PlatformTransaction {
    return {
      id: row.id,
      transactionNo: row.transaction_no,
      bookingId: row.booking_id,
      vehicleId: row.vehicle_id,
      amount: row.amount,
      paymentMethod: row.payment_method,
      paidAt: row.paid_at,
      status: row.status,
      platform: row.platform,
      remark: row.remark
    }
  }
}

export class StoreAccountService {
  static create(data: Omit<StoreAccount, 'id'>): StoreAccount {
    const id = generateId()

    const stmt = db.prepare(`
      INSERT INTO store_accounts (id, transaction_no, booking_id, vehicle_id, amount, account_type, category, recorded_at, recorded_by, remark)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    stmt.run(
      id,
      data.transactionNo,
      data.bookingId,
      data.vehicleId,
      data.amount,
      data.accountType,
      data.category,
      data.recordedAt,
      data.recordedBy,
      data.remark
    )

    return this.getById(id)!
  }

  static getById(id: string): StoreAccount | null {
    const stmt = db.prepare('SELECT * FROM store_accounts WHERE id = ?')
    const row = stmt.get(id) as any
    return row ? this.rowToStoreAccount(row) : null
  }

  static getByTransactionNo(transactionNo: string): StoreAccount | null {
    const stmt = db.prepare('SELECT * FROM store_accounts WHERE transaction_no = ?')
    const row = stmt.get(transactionNo) as any
    return row ? this.rowToStoreAccount(row) : null
  }

  static list(filters?: {
    startDate?: string
    endDate?: string
    accountType?: string
    category?: string
  }): StoreAccount[] {
    let sql = 'SELECT * FROM store_accounts WHERE 1=1'
    const params: any[] = []

    if (filters?.startDate) { sql += ' AND recorded_at >= ?'; params.push(filters.startDate) }
    if (filters?.endDate) { sql += ' AND recorded_at <= ?'; params.push(filters.endDate) }
    if (filters?.accountType) { sql += ' AND account_type = ?'; params.push(filters.accountType) }
    if (filters?.category) { sql += ' AND category = ?'; params.push(filters.category) }

    sql += ' ORDER BY recorded_at DESC'

    const stmt = db.prepare(sql)
    const rows = stmt.all(...params) as any[]
    return rows.map(this.rowToStoreAccount)
  }

  private static rowToStoreAccount(row: any): StoreAccount {
    return {
      id: row.id,
      transactionNo: row.transaction_no,
      bookingId: row.booking_id,
      vehicleId: row.vehicle_id,
      amount: row.amount,
      accountType: row.account_type,
      category: row.category,
      recordedAt: row.recorded_at,
      recordedBy: row.recorded_by,
      remark: row.remark
    }
  }
}

export class ReconciliationService {
  static performReconciliation(date: string): ReconciliationRecord[] {
    const startOfDay = `${date} 00:00:00`
    const endOfDay = `${date} 23:59:59`

    const platformTxs = PlatformTransactionService.list({
      startDate: startOfDay,
      endDate: endOfDay,
      status: 'success'
    })

    const storeTxs = StoreAccountService.list({
      startDate: startOfDay,
      endDate: endOfDay,
      accountType: 'income'
    })

    const allStoreTxs = StoreAccountService.list({
      accountType: 'income'
    })

    const allPlatformTxs = PlatformTransactionService.list({
      status: 'success'
    })

    db.prepare('DELETE FROM reconciliation_records WHERE date = ?').run(date)

    const records: ReconciliationRecord[] = []
    const matchedPlatformIds = new Set<string>()
    const matchedStoreIds = new Set<string>()

    for (const pTx of platformTxs) {
      const matchingStoreTx = storeTxs.find(sTx =>
        !matchedStoreIds.has(sTx.id) &&
        (
          (pTx.bookingId && sTx.bookingId === pTx.bookingId) ||
          (pTx.vehicleId && sTx.vehicleId === pTx.vehicleId) ||
          Math.abs(pTx.amount - sTx.amount) < 0.01
        )
      )

      if (matchingStoreTx) {
        matchedPlatformIds.add(pTx.id)
        matchedStoreIds.add(matchingStoreTx.id)

        const diffAmount = Math.abs(pTx.amount - matchingStoreTx.amount)
        const isMatched = diffAmount < 0.01

        records.push(this.createRecord({
          date,
          platformTxId: pTx.id,
          storeTxId: matchingStoreTx.id,
          platformAmount: pTx.amount,
          storeAmount: matchingStoreTx.amount,
          diffAmount,
          status: isMatched ? 'matched' : 'unmatched',
          diffType: isMatched ? undefined : 'amount_mismatch'
        }))
      }
    }

    for (const pTx of platformTxs) {
      if (!matchedPlatformIds.has(pTx.id)) {
        const crossDateMatch = allStoreTxs.find(sTx =>
          !matchedStoreIds.has(sTx.id) &&
          Math.abs(pTx.amount - sTx.amount) < 0.01 &&
          sTx.recordedAt.substring(0, 10) !== date
        )

        if (crossDateMatch) {
          matchedPlatformIds.add(pTx.id)
          matchedStoreIds.add(crossDateMatch.id)
          records.push(this.createRecord({
            date,
            platformTxId: pTx.id,
            storeTxId: crossDateMatch.id,
            platformAmount: pTx.amount,
            storeAmount: crossDateMatch.amount,
            diffAmount: 0,
            status: 'unmatched',
            diffType: 'date_mismatch'
          }))
        } else {
          records.push(this.createRecord({
            date,
            platformTxId: pTx.id,
            platformAmount: pTx.amount,
            storeAmount: 0,
            diffAmount: pTx.amount,
            status: 'unmatched',
            diffType: 'missing_store'
          }))
        }
      }
    }

    for (const sTx of storeTxs) {
      if (!matchedStoreIds.has(sTx.id)) {
        const crossDateMatch = allPlatformTxs.find(pTx =>
          !matchedPlatformIds.has(pTx.id) &&
          Math.abs(pTx.amount - sTx.amount) < 0.01 &&
          pTx.paidAt.substring(0, 10) !== date
        )

        if (crossDateMatch) {
          matchedPlatformIds.add(crossDateMatch.id)
          matchedStoreIds.add(sTx.id)
          records.push(this.createRecord({
            date,
            platformTxId: crossDateMatch.id,
            storeTxId: sTx.id,
            platformAmount: crossDateMatch.amount,
            storeAmount: sTx.amount,
            diffAmount: 0,
            status: 'unmatched',
            diffType: 'date_mismatch'
          }))
        } else {
          records.push(this.createRecord({
            date,
            storeTxId: sTx.id,
            platformAmount: 0,
            storeAmount: sTx.amount,
            diffAmount: sTx.amount,
            status: 'unmatched',
            diffType: 'missing_platform'
          }))
        }
      }
    }

    return records
  }

  static createRecord(data: Omit<ReconciliationRecord, 'id' | 'createdAt'>): ReconciliationRecord {
    const id = generateId()
    const createdAt = now()

    const stmt = db.prepare(`
      INSERT INTO reconciliation_records (
        id, date, platform_tx_id, store_tx_id, platform_amount, store_amount,
        diff_amount, status, diff_type, reconciled_by, reconciled_at, remark, created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `)
    stmt.run(
      id,
      data.date,
      data.platformTxId,
      data.storeTxId,
      data.platformAmount,
      data.storeAmount,
      data.diffAmount,
      data.status,
      data.diffType,
      data.reconciledBy,
      data.reconciledAt,
      data.remark,
      createdAt
    )

    return this.getById(id)!
  }

  static reconcile(id: string, reconciledBy: string, remark?: string): ReconciliationRecord {
    const record = this.getById(id)
    if (!record) {
      throw new Error('对账记录不存在')
    }

    const stmt = db.prepare(`
      UPDATE reconciliation_records
      SET status = 'reconciled', reconciled_by = ?, reconciled_at = ?, remark = ?
      WHERE id = ?
    `)
    stmt.run(reconciledBy, now(), remark || record.remark, id)

    return this.getById(id)!
  }

  static batchReconcile(ids: string[], reconciledBy: string, remark?: string): number {
    if (!ids || ids.length === 0) {
      throw new Error('请选择要处理的记录')
    }
    if (!reconciledBy) {
      throw new Error('请输入处理人')
    }

    const ts = now()
    const placeholders = ids.map(() => '?').join(', ')
    const stmt = db.prepare(`
      UPDATE reconciliation_records
      SET status = 'reconciled', reconciled_by = ?, reconciled_at = ?, remark = COALESCE(?, remark)
      WHERE id IN (${placeholders}) AND status = 'unmatched'
    `)
    const result = stmt.run(reconciledBy, ts, remark || null, ...ids)
    return result.changes || 0
  }

  static getById(id: string): ReconciliationRecord | null {
    const stmt = db.prepare('SELECT * FROM reconciliation_records WHERE id = ?')
    const row = stmt.get(id) as any
    return row ? this.rowToReconciliation(row) : null
  }

  static list(filters?: {
    date?: string
    status?: string
    startDate?: string
    endDate?: string
  }): ReconciliationRecord[] {
    let sql = 'SELECT * FROM reconciliation_records WHERE 1=1'
    const params: any[] = []

    if (filters?.date) { sql += ' AND date = ?'; params.push(filters.date) }
    if (filters?.status) { sql += ' AND status = ?'; params.push(filters.status) }
    if (filters?.startDate) { sql += ' AND date >= ?'; params.push(filters.startDate) }
    if (filters?.endDate) { sql += ' AND date <= ?'; params.push(filters.endDate) }

    sql += ' ORDER BY date DESC, created_at DESC'

    const stmt = db.prepare(sql)
    const rows = stmt.all(...params) as any[]
    return rows.map(this.rowToReconciliation)
  }

  static getStats(date?: string): {
    total: number
    matched: number
    unmatched: number
    reconciled: number
    totalDiff: number
  } {
    let sql = 'SELECT * FROM reconciliation_records WHERE 1=1'
    const params: any[] = []

    if (date) { sql += ' AND date = ?'; params.push(date) }

    const stmt = db.prepare(sql)
    const rows = stmt.all(...params) as any[]

    const stats = {
      total: rows.length,
      matched: 0,
      unmatched: 0,
      reconciled: 0,
      totalDiff: 0
    }

    for (const row of rows) {
      if (row.status === 'matched') stats.matched++
      if (row.status === 'unmatched') stats.unmatched++
      if (row.status === 'reconciled') stats.reconciled++
      if (row.status === 'unmatched') stats.totalDiff += row.diff_amount
    }

    return stats
  }

  private static rowToReconciliation(row: any): ReconciliationRecord {
    return {
      id: row.id,
      date: row.date,
      platformTxId: row.platform_tx_id,
      storeTxId: row.store_tx_id,
      platformAmount: row.platform_amount,
      storeAmount: row.store_amount,
      diffAmount: row.diff_amount,
      status: row.status,
      diffType: row.diff_type,
      reconciledBy: row.reconciled_by,
      reconciledAt: row.reconciled_at,
      remark: row.remark,
      createdAt: row.created_at
    }
  }
}
