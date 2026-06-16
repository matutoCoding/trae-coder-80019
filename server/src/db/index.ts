import Database from 'better-sqlite3'
import path from 'path'
import fs from 'fs'

const dataDir = path.join(__dirname, '../../data')
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true })
}

const dbPath = path.join(dataDir, 'auto-repair.db')
const db = new Database(dbPath)

db.pragma('journal_mode = WAL')
db.pragma('foreign_keys = ON')

function initTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS stations (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('lift', 'flat', 'inspection', 'wash')),
      status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'inactive', 'maintenance')),
      hourly_rate REAL NOT NULL DEFAULT 0,
      description TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS vehicles (
      id TEXT PRIMARY KEY,
      plate_number TEXT NOT NULL UNIQUE,
      brand TEXT NOT NULL,
      model TEXT NOT NULL,
      color TEXT,
      owner_name TEXT NOT NULL,
      owner_phone TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS bookings (
      id TEXT PRIMARY KEY,
      station_id TEXT NOT NULL,
      vehicle_id TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'scheduled' CHECK(status IN ('scheduled', 'in_progress', 'completed', 'cancelled')),
      service_type TEXT NOT NULL,
      mechanic TEXT,
      remarks TEXT,
      is_merged INTEGER NOT NULL DEFAULT 0,
      merged_from_ids TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (station_id) REFERENCES stations(id),
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
    );

    CREATE INDEX IF NOT EXISTS idx_bookings_station ON bookings(station_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_vehicle ON bookings(vehicle_id);
    CREATE INDEX IF NOT EXISTS idx_bookings_time ON bookings(start_time, end_time);

    CREATE TABLE IF NOT EXISTS platform_transactions (
      id TEXT PRIMARY KEY,
      transaction_no TEXT NOT NULL UNIQUE,
      booking_id TEXT,
      vehicle_id TEXT,
      amount REAL NOT NULL,
      payment_method TEXT NOT NULL,
      paid_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'success' CHECK(status IN ('success', 'refunded', 'failed')),
      platform TEXT NOT NULL,
      remark TEXT,
      FOREIGN KEY (booking_id) REFERENCES bookings(id),
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
    );

    CREATE TABLE IF NOT EXISTS store_accounts (
      id TEXT PRIMARY KEY,
      transaction_no TEXT NOT NULL UNIQUE,
      booking_id TEXT,
      vehicle_id TEXT,
      amount REAL NOT NULL,
      account_type TEXT NOT NULL CHECK(account_type IN ('income', 'expense')),
      category TEXT NOT NULL,
      recorded_at TEXT NOT NULL,
      recorded_by TEXT NOT NULL,
      remark TEXT,
      FOREIGN KEY (booking_id) REFERENCES bookings(id),
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
    );

    CREATE TABLE IF NOT EXISTS reconciliation_records (
      id TEXT PRIMARY KEY,
      date TEXT NOT NULL,
      platform_tx_id TEXT,
      store_tx_id TEXT,
      platform_amount REAL NOT NULL DEFAULT 0,
      store_amount REAL NOT NULL DEFAULT 0,
      diff_amount REAL NOT NULL DEFAULT 0,
      status TEXT NOT NULL CHECK(status IN ('matched', 'unmatched', 'reconciled')),
      diff_type TEXT CHECK(diff_type IN ('amount_mismatch', 'missing_platform', 'missing_store', 'date_mismatch')),
      reconciled_by TEXT,
      reconciled_at TEXT,
      remark TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (platform_tx_id) REFERENCES platform_transactions(id),
      FOREIGN KEY (store_tx_id) REFERENCES store_accounts(id)
    );

    CREATE TABLE IF NOT EXISTS settlements (
      id TEXT PRIMARY KEY,
      booking_id TEXT NOT NULL UNIQUE,
      station_id TEXT NOT NULL,
      vehicle_id TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      total_hours REAL NOT NULL,
      hourly_rate REAL NOT NULL,
      labor_cost REAL NOT NULL,
      material_cost REAL DEFAULT 0,
      total_amount REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'unsettled' CHECK(status IN ('unsettled', 'settled')),
      settled_at TEXT,
      settled_by TEXT,
      created_at TEXT NOT NULL,
      FOREIGN KEY (booking_id) REFERENCES bookings(id),
      FOREIGN KEY (station_id) REFERENCES stations(id),
      FOREIGN KEY (vehicle_id) REFERENCES vehicles(id)
    );
  `)
}

initTables()

export default db
