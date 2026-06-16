import express, { Request, Response } from 'express'
import { StationService } from '../services/StationService'
import { VehicleService } from '../services/VehicleService'
import { BookingService } from '../services/BookingService'
import { PlatformTransactionService, StoreAccountService, ReconciliationService } from '../services/ReconciliationService'
import { SettlementService } from '../services/SettlementService'
import type { ApiResponse } from '../types'

const router = express.Router()

function handleResponse<T>(res: Response, data: T, message = 'success') {
  const response: ApiResponse<T> = { code: 200, message, data }
  res.json(response)
}

function handleError(res: Response, error: unknown, code = 400) {
  const message = error instanceof Error ? error.message : 'Unknown error'
  const response: ApiResponse = { code, message }
  res.status(code).json(response)
}

router.get('/health', (req: Request, res: Response) => {
  handleResponse(res, { status: 'ok' })
})

router.get('/stations', (req: Request, res: Response) => {
  try {
    const { type, status } = req.query
    const data = StationService.list({ type: type as string, status: status as string })
    handleResponse(res, data)
  } catch (e) { handleError(res, e) }
})

router.post('/stations', (req: Request, res: Response) => {
  try {
    const data = StationService.create(req.body)
    handleResponse(res, data, '创建成功')
  } catch (e) { handleError(res, e) }
})

router.put('/stations/:id', (req: Request, res: Response) => {
  try {
    const data = StationService.update(req.params.id, req.body)
    handleResponse(res, data, '更新成功')
  } catch (e) { handleError(res, e) }
})

router.delete('/stations/:id', (req: Request, res: Response) => {
  try {
    const success = StationService.delete(req.params.id)
    handleResponse(res, { success }, success ? '删除成功' : '删除失败')
  } catch (e) { handleError(res, e) }
})

router.get('/vehicles', (req: Request, res: Response) => {
  try {
    const { keyword } = req.query
    const data = VehicleService.list(keyword as string)
    handleResponse(res, data)
  } catch (e) { handleError(res, e) }
})

router.post('/vehicles', (req: Request, res: Response) => {
  try {
    const data = VehicleService.create(req.body)
    handleResponse(res, data, '创建成功')
  } catch (e) { handleError(res, e) }
})

router.put('/vehicles/:id', (req: Request, res: Response) => {
  try {
    const data = VehicleService.update(req.params.id, req.body)
    handleResponse(res, data, '更新成功')
  } catch (e) { handleError(res, e) }
})

router.delete('/vehicles/:id', (req: Request, res: Response) => {
  try {
    const success = VehicleService.delete(req.params.id)
    handleResponse(res, { success }, success ? '删除成功' : '删除失败')
  } catch (e) { handleError(res, e) }
})

router.get('/bookings', (req: Request, res: Response) => {
  try {
    const { stationId, vehicleId, status, startDate, endDate } = req.query
    const data = BookingService.list({
      stationId: stationId as string,
      vehicleId: vehicleId as string,
      status: status as string,
      startDate: startDate as string,
      endDate: endDate as string
    })
    handleResponse(res, data)
  } catch (e) { handleError(res, e) }
})

router.get('/bookings/:id', (req: Request, res: Response) => {
  try {
    const data = BookingService.getDetailWithVehicle(req.params.id)
    handleResponse(res, data)
  } catch (e) { handleError(res, e) }
})

router.post('/bookings', (req: Request, res: Response) => {
  try {
    const data = BookingService.create(req.body)
    handleResponse(res, data, '创建成功')
  } catch (e) { handleError(res, e) }
})

router.put('/bookings/:id', (req: Request, res: Response) => {
  try {
    const data = BookingService.update(req.params.id, req.body)
    handleResponse(res, data, '更新成功')
  } catch (e) { handleError(res, e) }
})

router.delete('/bookings/:id', (req: Request, res: Response) => {
  try {
    const success = BookingService.delete(req.params.id)
    handleResponse(res, { success }, success ? '删除成功' : '删除失败')
  } catch (e) { handleError(res, e) }
})

router.post('/bookings/:id/split', (req: Request, res: Response) => {
  try {
    const { splitTime } = req.body
    const data = BookingService.splitBooking(req.params.id, splitTime)
    handleResponse(res, data, '拆分成功')
  } catch (e) { handleError(res, e) }
})

router.post('/bookings/merge', (req: Request, res: Response) => {
  try {
    const { bookingIds } = req.body
    const data = BookingService.mergeBookings(bookingIds)
    handleResponse(res, data, '合并成功')
  } catch (e) { handleError(res, e) }
})

router.get('/platform-transactions', (req: Request, res: Response) => {
  try {
    const { startDate, endDate, status, platform } = req.query
    const data = PlatformTransactionService.list({
      startDate: startDate as string,
      endDate: endDate as string,
      status: status as string,
      platform: platform as string
    })
    handleResponse(res, data)
  } catch (e) { handleError(res, e) }
})

router.post('/platform-transactions', (req: Request, res: Response) => {
  try {
    const data = PlatformTransactionService.create(req.body)
    handleResponse(res, data, '创建成功')
  } catch (e) { handleError(res, e) }
})

router.get('/store-accounts', (req: Request, res: Response) => {
  try {
    const { startDate, endDate, accountType, category } = req.query
    const data = StoreAccountService.list({
      startDate: startDate as string,
      endDate: endDate as string,
      accountType: accountType as string,
      category: category as string
    })
    handleResponse(res, data)
  } catch (e) { handleError(res, e) }
})

router.post('/store-accounts', (req: Request, res: Response) => {
  try {
    const data = StoreAccountService.create(req.body)
    handleResponse(res, data, '创建成功')
  } catch (e) { handleError(res, e) }
})

router.get('/reconciliation', (req: Request, res: Response) => {
  try {
    const { date, status, startDate, endDate } = req.query
    const data = ReconciliationService.list({
      date: date as string,
      status: status as string,
      startDate: startDate as string,
      endDate: endDate as string
    })
    handleResponse(res, data)
  } catch (e) { handleError(res, e) }
})

router.post('/reconciliation/perform', (req: Request, res: Response) => {
  try {
    const { date } = req.body
    const data = ReconciliationService.performReconciliation(date)
    handleResponse(res, data, '对账完成')
  } catch (e) { handleError(res, e) }
})

router.post('/reconciliation/:id/reconcile', (req: Request, res: Response) => {
  try {
    const { reconciledBy, remark } = req.body
    const data = ReconciliationService.reconcile(req.params.id, reconciledBy, remark)
    handleResponse(res, data, '处理成功')
  } catch (e) { handleError(res, e) }
})

router.post('/reconciliation/batch-reconcile', (req: Request, res: Response) => {
  try {
    const { ids, reconciledBy, remark } = req.body
    const count = ReconciliationService.batchReconcile(ids, reconciledBy, remark)
    handleResponse(res, { count }, `成功处理 ${count} 条记录`)
  } catch (e) { handleError(res, e) }
})

router.get('/reconciliation/stats', (req: Request, res: Response) => {
  try {
    const { date } = req.query
    const data = ReconciliationService.getStats(date as string)
    handleResponse(res, data)
  } catch (e) { handleError(res, e) }
})

router.get('/settlements', (req: Request, res: Response) => {
  try {
    const { stationId, vehicleId, status, startDate, endDate } = req.query
    const data = SettlementService.list({
      stationId: stationId as string,
      vehicleId: vehicleId as string,
      status: status as string,
      startDate: startDate as string,
      endDate: endDate as string
    })
    handleResponse(res, data)
  } catch (e) { handleError(res, e) }
})

router.post('/settlements', (req: Request, res: Response) => {
  try {
    const { bookingId, materialCost } = req.body
    const data = SettlementService.createFromBooking(bookingId, materialCost)
    handleResponse(res, data, '创建成功')
  } catch (e) { handleError(res, e) }
})

router.post('/settlements/:id/settle', (req: Request, res: Response) => {
  try {
    const { settledBy } = req.body
    const data = SettlementService.settle(req.params.id, settledBy)
    handleResponse(res, data, '结算成功')
  } catch (e) { handleError(res, e) }
})

router.get('/settlements/stats', (req: Request, res: Response) => {
  try {
    const { startDate, endDate } = req.query
    const data = SettlementService.getStats({
      startDate: startDate as string,
      endDate: endDate as string
    })
    handleResponse(res, data)
  } catch (e) { handleError(res, e) }
})

export default router
