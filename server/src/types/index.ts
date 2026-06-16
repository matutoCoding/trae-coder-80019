export interface Station {
  id: string
  name: string
  type: 'lift' | 'flat' | 'inspection' | 'wash'
  status: 'active' | 'inactive' | 'maintenance'
  hourlyRate: number
  description?: string
  createdAt: string
  updatedAt: string
}

export interface Vehicle {
  id: string
  plateNumber: string
  brand: string
  model: string
  color?: string
  ownerName: string
  ownerPhone: string
  createdAt: string
  updatedAt: string
}

export interface Booking {
  id: string
  stationId: string
  vehicleId: string
  startTime: string
  endTime: string
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled'
  serviceType: string
  mechanic?: string
  remarks?: string
  isMerged: boolean
  mergedFromIds?: string[]
  createdAt: string
  updatedAt: string
}

export interface PlatformTransaction {
  id: string
  transactionNo: string
  bookingId?: string
  vehicleId?: string
  amount: number
  paymentMethod: string
  paidAt: string
  status: 'success' | 'refunded' | 'failed'
  platform: string
  remark?: string
}

export interface StoreAccount {
  id: string
  transactionNo: string
  bookingId?: string
  vehicleId?: string
  amount: number
  accountType: 'income' | 'expense'
  category: string
  recordedAt: string
  recordedBy: string
  remark?: string
}

export interface ReconciliationRecord {
  id: string
  date: string
  platformTxId?: string
  storeTxId?: string
  platformAmount: number
  storeAmount: number
  diffAmount: number
  status: 'matched' | 'unmatched' | 'reconciled'
  diffType?: 'amount_mismatch' | 'missing_platform' | 'missing_store' | 'date_mismatch'
  reconciledBy?: string
  reconciledAt?: string
  remark?: string
  createdAt: string
}

export interface Settlement {
  id: string
  bookingId: string
  stationId: string
  vehicleId: string
  startTime: string
  endTime: string
  totalHours: number
  hourlyRate: number
  laborCost: number
  materialCost?: number
  totalAmount: number
  status: 'unsettled' | 'settled'
  settledAt?: string
  settledBy?: string
  createdAt: string
}

export interface ApiResponse<T = any> {
  code: number
  message: string
  data?: T
}
