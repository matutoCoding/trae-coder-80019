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
  vehicle?: Vehicle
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

export interface ReconciliationStats {
  total: number
  matched: number
  unmatched: number
  reconciled: number
  totalDiff: number
}

export interface SettlementStats {
  totalCount: number
  settledCount: number
  unsettledCount: number
  totalLaborCost: number
  totalMaterialCost: number
  totalAmount: number
  totalHours: number
}

export const stationTypeLabels: Record<string, string> = {
  lift: '举升机',
  flat: '平板工位',
  inspection: '检测工位',
  wash: '洗车位'
}

export const stationStatusLabels: Record<string, string> = {
  active: '正常',
  inactive: '停用',
  maintenance: '维护中'
}

export const bookingStatusLabels: Record<string, string> = {
  scheduled: '待服务',
  in_progress: '进行中',
  completed: '已完成',
  cancelled: '已取消'
}

export const bookingStatusColors: Record<string, string> = {
  scheduled: '#e6a23c',
  in_progress: '#409eff',
  completed: '#67c23a',
  cancelled: '#909399'
}

export const reconciliationStatusLabels: Record<string, string> = {
  matched: '已匹配',
  unmatched: '待核对',
  reconciled: '已处理'
}

export const reconciliationStatusColors: Record<string, string> = {
  matched: '#67c23a',
  unmatched: '#f56c6c',
  reconciled: '#409eff'
}

export const diffTypeLabels: Record<string, string> = {
  amount_mismatch: '金额不符',
  missing_platform: '平台缺失',
  missing_store: '门店缺失',
  date_mismatch: '日期不符'
}
