import { StationService } from '../services/StationService'
import { VehicleService } from '../services/VehicleService'
import { BookingService } from '../services/BookingService'
import { PlatformTransactionService, StoreAccountService } from '../services/ReconciliationService'
import dayjs from 'dayjs'

export function initMockData() {
  const stations = StationService.list()
  if (stations.length === 0) {
    const stationTypes = [
      { name: '举升机1号', type: 'lift' as const, hourlyRate: 120 },
      { name: '举升机2号', type: 'lift' as const, hourlyRate: 120 },
      { name: '举升机3号', type: 'lift' as const, hourlyRate: 120 },
      { name: '平板工位1号', type: 'flat' as const, hourlyRate: 80 },
      { name: '检测工位', type: 'inspection' as const, hourlyRate: 150 },
      { name: '洗车位', type: 'wash' as const, hourlyRate: 50 }
    ]
    for (const s of stationTypes) {
      StationService.create({ ...s, status: 'active', description: `${s.name}工位` })
    }
    console.log('Mock stations created')
  }

  const vehicles = VehicleService.list()
  if (vehicles.length === 0) {
    const mockVehicles = [
      { plateNumber: '京A12345', brand: '宝马', model: '530Li', color: '黑色', ownerName: '张三', ownerPhone: '13800138001' },
      { plateNumber: '京B67890', brand: '奔驰', model: 'E300L', color: '白色', ownerName: '李四', ownerPhone: '13800138002' },
      { plateNumber: '京C11111', brand: '奥迪', model: 'A6L', color: '银色', ownerName: '王五', ownerPhone: '13800138003' },
      { plateNumber: '京D22222', brand: '丰田', model: '凯美瑞', color: '黑色', ownerName: '赵六', ownerPhone: '13800138004' },
      { plateNumber: '京E33333', brand: '本田', model: '雅阁', color: '白色', ownerName: '钱七', ownerPhone: '13800138005' }
    ]
    for (const v of mockVehicles) {
      VehicleService.create(v)
    }
    console.log('Mock vehicles created')
  }

  const allStations = StationService.list({ status: 'active' })
  const allVehicles = VehicleService.list()
  const bookings = BookingService.list()

  if (bookings.length === 0 && allStations.length > 0 && allVehicles.length > 0) {
    const today = dayjs()
    const serviceTypes = ['常规保养', '轮胎更换', '刹车检修', '发动机维修', '钣金喷漆', '空调检修']
    const mechanics = ['张师傅', '李师傅', '王师傅', '刘师傅']

    const liftStations = allStations.filter(s => s.type === 'lift')

    for (let dayOffset = 0; dayOffset < 3; dayOffset++) {
      const baseDate = today.add(dayOffset, 'day')
      for (let i = 0; i < 2; i++) {
        const startHour = 9 + i * 3
        const startTime = baseDate.hour(startHour).minute(0).second(0).format('YYYY-MM-DD HH:mm:ss')
        const endTime = baseDate.hour(startHour + 2).minute(0).second(0).format('YYYY-MM-DD HH:mm:ss')

        try {
          BookingService.create({
            stationId: liftStations[i % liftStations.length].id,
            vehicleId: allVehicles[i % allVehicles.length].id,
            startTime,
            endTime,
            status: 'scheduled',
            serviceType: serviceTypes[i % serviceTypes.length],
            mechanic: mechanics[i % mechanics.length],
            remarks: `预约${i + 1}`,
            autoMerge: false
          })
        } catch (e) {
          console.log('Skip overlapping booking')
        }
      }

      const adjStartTime = baseDate.hour(13).minute(0).second(0).format('YYYY-MM-DD HH:mm:ss')
      const adjEndTime = baseDate.hour(14).minute(0).second(0).format('YYYY-MM-DD HH:mm:ss')
      const adjStartTime2 = baseDate.hour(14).minute(0).second(0).format('YYYY-MM-DD HH:mm:ss')
      const adjEndTime2 = baseDate.hour(15).minute(0).second(0).format('YYYY-MM-DD HH:mm:ss')

      try {
        const booking1 = BookingService.create({
          stationId: liftStations[0].id,
          vehicleId: allVehicles[0].id,
          startTime: adjStartTime,
          endTime: adjEndTime,
          status: 'scheduled',
          serviceType: '常规保养',
          mechanic: '张师傅',
          remarks: '合并测试1',
          autoMerge: false
        })

        const booking2 = BookingService.create({
          stationId: liftStations[0].id,
          vehicleId: allVehicles[0].id,
          startTime: adjStartTime2,
          endTime: adjEndTime2,
          status: 'scheduled',
          serviceType: '常规保养',
          mechanic: '张师傅',
          remarks: '合并测试2',
          autoMerge: false
        })

        BookingService.mergeBookings([booking1.id, booking2.id])
        console.log('Created merged booking')
      } catch (e) {
        console.log('Skip merged booking')
      }
    }
    console.log('Mock bookings created')
  }

  const platformTxs = PlatformTransactionService.list()
  if (platformTxs.length === 0) {
    const today = dayjs()
    for (let i = 0; i < 8; i++) {
      PlatformTransactionService.create({
        transactionNo: `PT${today.format('YYYYMMDD')}${String(i + 1).padStart(4, '0')}`,
        amount: [380, 520, 1200, 680, 450, 890, 320, 750][i],
        paymentMethod: ['wechat', 'alipay', 'wechat', 'card', 'wechat', 'alipay', 'wechat', 'card'][i],
        paidAt: today.subtract(i, 'day').hour(10 + i).minute(30).format('YYYY-MM-DD HH:mm:ss'),
        status: 'success',
        platform: ['企业微信', '支付宝', '企业微信', '银行卡', '企业微信', '支付宝', '企业微信', '银行卡'][i],
        remark: `平台收款${i + 1}`
      })
    }
    console.log('Mock platform transactions created')
  }

  const storeTxs = StoreAccountService.list()
  if (storeTxs.length === 0) {
    const today = dayjs()
    const amounts = [380, 520, 1200, 680, 450, 890, 320, 750, 200]
    for (let i = 0; i < 9; i++) {
      StoreAccountService.create({
        transactionNo: `ST${today.format('YYYYMMDD')}${String(i + 1).padStart(4, '0')}`,
        amount: amounts[i],
        accountType: i === 8 ? 'expense' : 'income',
        category: i === 8 ? '耗材采购' : ['维修费', '保养费', '维修费', '配件费', '保养费', '维修费', '洗车费', '维修费'][i],
        recordedAt: today.subtract(i, 'day').hour(11 + i).minute(0).format('YYYY-MM-DD HH:mm:ss'),
        recordedBy: '财务员',
        remark: i === 8 ? '购买机油滤芯' : `门店记账${i + 1}`
      })
    }
    console.log('Mock store accounts created')
  }

  console.log('Mock data initialization complete')
}
