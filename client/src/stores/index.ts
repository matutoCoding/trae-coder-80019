import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import type { Station, Vehicle, Booking, ReconciliationRecord, Settlement, ReconciliationStats, SettlementStats } from '../types'
import { stationApi, vehicleApi, bookingApi, reconciliationApi, settlementApi } from '../api'

export const useAppStore = defineStore('app', () => {
  const stations = ref<Station[]>([])
  const vehicles = ref<Vehicle[]>([])
  const bookings = ref<Booking[]>([])
  const reconciliationRecords = ref<ReconciliationRecord[]>([])
  const settlements = ref<Settlement[]>([])
  const reconciliationStats = ref<ReconciliationStats | null>(null)
  const settlementStats = ref<SettlementStats | null>(null)
  const loading = ref(false)

  const stationMap = computed(() => {
    const map = new Map<string, Station>()
    stations.value.forEach(s => map.set(s.id, s))
    return map
  })

  const vehicleMap = computed(() => {
    const map = new Map<string, Vehicle>()
    vehicles.value.forEach(v => map.set(v.id, v))
    return map
  })

  async function loadStations() {
    loading.value = true
    try {
      const data = await stationApi.list()
      stations.value = data as Station[]
    } finally {
      loading.value = false
    }
  }

  async function loadVehicles(keyword?: string) {
    loading.value = true
    try {
      const data = await vehicleApi.list({ keyword })
      vehicles.value = data as Vehicle[]
    } finally {
      loading.value = false
    }
  }

  async function loadBookings(params?: any) {
    loading.value = true
    try {
      const data = await bookingApi.list(params)
      bookings.value = data as Booking[]
    } finally {
      loading.value = false
    }
  }

  async function loadReconciliation(params?: any) {
    loading.value = true
    try {
      const data = await reconciliationApi.list(params)
      reconciliationRecords.value = data as ReconciliationRecord[]
    } finally {
      loading.value = false
    }
  }

  async function loadReconciliationStats(date?: string) {
    try {
      const data = await reconciliationApi.stats(date)
      reconciliationStats.value = data as ReconciliationStats
    } catch (e) {
      console.error(e)
    }
  }

  async function loadSettlements(params?: any) {
    loading.value = true
    try {
      const data = await settlementApi.list(params)
      settlements.value = data as Settlement[]
    } finally {
      loading.value = false
    }
  }

  async function loadSettlementStats(params?: any) {
    try {
      const data = await settlementApi.stats(params)
      settlementStats.value = data as SettlementStats
    } catch (e) {
      console.error(e)
    }
  }

  async function loadAll() {
    await Promise.all([
      loadStations(),
      loadVehicles(),
      loadBookings(),
      loadReconciliation(),
      loadReconciliationStats(),
      loadSettlements(),
      loadSettlementStats()
    ])
  }

  return {
    stations,
    vehicles,
    bookings,
    reconciliationRecords,
    settlements,
    reconciliationStats,
    settlementStats,
    loading,
    stationMap,
    vehicleMap,
    loadStations,
    loadVehicles,
    loadBookings,
    loadReconciliation,
    loadReconciliationStats,
    loadSettlements,
    loadSettlementStats,
    loadAll
  }
})
