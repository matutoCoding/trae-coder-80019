import axios from 'axios'
import type { ApiResponse } from '../types'

const request = axios.create({
  baseURL: '/api',
  timeout: 10000
})

request.interceptors.response.use(
  (response) => {
    const res: ApiResponse = response.data
    if (res.code !== 200) {
      return Promise.reject(new Error(res.message || '请求失败'))
    }
    return res.data
  },
  (error) => {
    return Promise.reject(error)
  }
)

export const stationApi = {
  list: (params?: { type?: string; status?: string }) =>
    request.get<any[]>('/stations', { params }),
  create: (data: any) => request.post<any>('/stations', data),
  update: (id: string, data: any) => request.put<any>(`/stations/${id}`, data),
  delete: (id: string) => request.delete(`/stations/${id}`)
}

export const vehicleApi = {
  list: (params?: { keyword?: string }) =>
    request.get<any[]>('/vehicles', { params }),
  create: (data: any) => request.post<any>('/vehicles', data),
  update: (id: string, data: any) => request.put<any>(`/vehicles/${id}`, data),
  delete: (id: string) => request.delete(`/vehicles/${id}`)
}

export const bookingApi = {
  list: (params?: {
    stationId?: string
    vehicleId?: string
    status?: string
    startDate?: string
    endDate?: string
  }) => request.get<any[]>('/bookings', { params }),
  get: (id: string) => request.get<any>(`/bookings/${id}`),
  create: (data: any) => request.post<any>('/bookings', data),
  update: (id: string, data: any) => request.put<any>(`/bookings/${id}`, data),
  delete: (id: string) => request.delete(`/bookings/${id}`),
  split: (id: string, splitTime: string) =>
    request.post<any[]>(`/bookings/${id}/split`, { splitTime }),
  merge: (bookingIds: string[]) =>
    request.post<any>('/bookings/merge', { bookingIds })
}

export const platformTxApi = {
  list: (params?: {
    startDate?: string
    endDate?: string
    status?: string
    platform?: string
  }) => request.get<any[]>('/platform-transactions', { params }),
  create: (data: any) => request.post<any>('/platform-transactions', data)
}

export const storeAccountApi = {
  list: (params?: {
    startDate?: string
    endDate?: string
    accountType?: string
    category?: string
  }) => request.get<any[]>('/store-accounts', { params }),
  create: (data: any) => request.post<any>('/store-accounts', data)
}

export const reconciliationApi = {
  list: (params?: {
    date?: string
    status?: string
    startDate?: string
    endDate?: string
  }) => request.get<any[]>('/reconciliation', { params }),
  perform: (date: string) =>
    request.post<any[]>('/reconciliation/perform', { date }),
  reconcile: (id: string, reconciledBy: string, remark?: string) =>
    request.post<any>(`/reconciliation/${id}/reconcile`, { reconciledBy, remark }),
  batchReconcile: (ids: string[], reconciledBy: string, remark?: string) =>
    request.post<any>('/reconciliation/batch-reconcile', { ids, reconciledBy, remark }),
  stats: (date?: string) =>
    request.get<any>('/reconciliation/stats', { params: { date } })
}

export const settlementApi = {
  list: (params?: {
    stationId?: string
    vehicleId?: string
    status?: string
    startDate?: string
    endDate?: string
  }) => request.get<any[]>('/settlements', { params }),
  create: (bookingId: string, materialCost?: number) =>
    request.post<any>('/settlements', { bookingId, materialCost }),
  settle: (id: string, settledBy: string) =>
    request.post<any>(`/settlements/${id}/settle`, { settledBy }),
  stats: (params?: { startDate?: string; endDate?: string }) =>
    request.get<any>('/settlements/stats', { params })
}

export default request
