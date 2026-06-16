<template>
  <div class="schedule-view">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span class="title">工位排期</span>
          <div class="header-actions">
            <el-select
              v-model="viewMode"
              style="width: 120px; margin-right: 12px"
              @change="handleViewModeChange"
            >
              <el-option label="按工位视图" value="station" />
              <el-option label="按技师视图" value="mechanic" />
            </el-select>
            <el-select
              v-if="viewMode === 'mechanic'"
              v-model="filterMechanic"
              placeholder="选择技师"
              style="width: 140px; margin-right: 12px"
              clearable
            >
              <el-option v-for="m in allMechanics" :key="m" :label="m" :value="m" />
            </el-select>
            <el-select
              v-model="filterServiceType"
              placeholder="服务类型"
              style="width: 140px; margin-right: 12px"
              clearable
            >
              <el-option label="常规保养" value="常规保养" />
              <el-option label="轮胎更换" value="轮胎更换" />
              <el-option label="刹车检修" value="刹车检修" />
              <el-option label="发动机维修" value="发动机维修" />
              <el-option label="钣金喷漆" value="钣金喷漆" />
              <el-option label="空调检修" value="空调检修" />
              <el-option label="故障诊断" value="故障诊断" />
            </el-select>
            <el-button-group>
              <el-button @click="changeDate(-1)">
                <el-icon><ArrowLeft /></el-icon>
                前一天
              </el-button>
              <el-date-picker
                v-model="currentDate"
                type="date"
                format="YYYY年MM月DD日"
                value-format="YYYY-MM-DD"
                style="width: 160px"
                @change="loadBookings"
              />
              <el-button @click="changeDate(1)">
                后一天
                <el-icon><ArrowRight /></el-icon>
              </el-button>
            </el-button-group>
            <el-button type="primary" style="margin-left: 12px" @click="goToday">
              <el-icon><Calendar /></el-icon>
              今天
            </el-button>
            <el-button type="success" style="margin-left: 12px" @click="openCreateDialog">
              <el-icon><Plus /></el-icon>
              新增预约
            </el-button>
          </div>
        </div>
      </template>

      <div class="schedule-container" @mousemove="handleMouseMove" @mouseup="handleMouseUp" @mouseleave="handleMouseUp">
        <div class="time-header">
          <div class="station-label">{{ viewMode === 'station' ? '工位' : '技师' }}</div>
          <div class="time-slots">
            <div v-for="hour in timeSlots" :key="hour" class="time-slot" :class="{ 'work-hour': isWorkHour(hour) }">
              {{ String(hour).padStart(2, '0') }}:00
            </div>
          </div>
        </div>

        <div class="schedule-body">
          <template v-if="viewMode === 'station'">
            <div v-for="station in activeStations" :key="station.id" class="station-row" :data-station-id="station.id">
              <div class="station-cell">
                <div class="station-name">{{ station.name }}</div>
                <div class="station-type">{{ stationTypeLabels[station.type] }}</div>
              </div>
              <div class="booking-area" ref="bookingAreaRef">
                <div
                  v-for="booking in getStationBookings(station.id)"
                  :key="booking.id"
                  class="booking-block"
                  :style="getBookingStyle(booking)"
                  :class="{
                    'is-merged': booking.isMerged,
                    ...getStatusClass(booking.status),
                    'is-dragging': dragState.bookingId === booking.id && dragState.mode,
                    'is-resizing-left': resizeState.bookingId === booking.id && resizeState.edge === 'left',
                    'is-resizing-right': resizeState.bookingId === booking.id && resizeState.edge === 'right'
                  }"
                  @click="showBookingDetail(booking)"
                  @mousedown.stop="handleBlockMouseDown($event, booking)"
                >
                  <div
                    v-if="booking.status !== 'cancelled'"
                    class="resize-handle resize-handle-left"
                    @mousedown.stop="handleResizeStart($event, booking, 'left')"
                  ></div>
                  <div class="booking-content">
                    <div class="booking-plate">{{ getVehiclePlate(booking.vehicleId) }}</div>
                    <div class="booking-time">{{ formatBookingTime(booking) }}</div>
                    <div class="booking-service">{{ booking.serviceType }}</div>
                    <div class="booking-mechanic" v-if="booking.mechanic">{{ booking.mechanic }}</div>
                    <el-icon v-if="booking.isMerged" class="merge-icon"><Link /></el-icon>
                  </div>
                  <div
                    v-if="booking.status !== 'cancelled'"
                    class="resize-handle resize-handle-right"
                    @mousedown.stop="handleResizeStart($event, booking, 'right')"
                  ></div>
                </div>
              </div>
            </div>
          </template>

          <template v-else>
            <div v-for="mechanic in displayMechanics" :key="mechanic" class="station-row">
              <div class="station-cell">
                <div class="station-name">{{ mechanic }}</div>
                <div class="station-type">技师</div>
              </div>
              <div class="booking-area">
                <div
                  v-for="booking in getMechanicBookings(mechanic)"
                  :key="booking.id"
                  class="booking-block"
                  :style="getBookingStyle(booking)"
                  :class="{
                    'is-merged': booking.isMerged,
                    ...getStatusClass(booking.status)
                  }"
                  @click="showBookingDetail(booking)"
                >
                  <div class="booking-content">
                    <div class="booking-plate">{{ getVehiclePlate(booking.vehicleId) }}</div>
                    <div class="booking-time">{{ formatBookingTime(booking) }}</div>
                    <div class="booking-service">{{ booking.serviceType }}</div>
                    <div class="booking-station">{{ getStationName(booking.stationId) }}</div>
                    <el-icon v-if="booking.isMerged" class="merge-icon"><Link /></el-icon>
                  </div>
                </div>
              </div>
            </div>
            <el-empty v-if="displayMechanics.length === 0" description="当前日期暂无技师工单" />
          </template>
        </div>
      </div>

      <div class="legend">
        <div class="legend-item">
          <span class="legend-color scheduled"></span>
          <span>待服务</span>
        </div>
        <div class="legend-item">
          <span class="legend-color in_progress"></span>
          <span>进行中</span>
        </div>
        <div class="legend-item">
          <span class="legend-color completed"></span>
          <span>已完成</span>
        </div>
        <div class="legend-item">
          <span class="legend-color merged"></span>
          <span>已合并</span>
        </div>
        <div class="legend-item" v-if="viewMode === 'station'">
          <span class="legend-tip">💡 拖拽可移动工位，左右边缘可调整时间</span>
        </div>
      </div>
    </el-card>

    <el-dialog v-model="detailDialogVisible" title="预约详情" width="500px">
      <div v-if="currentBooking" class="booking-detail">
        <el-descriptions :column="2" border>
          <el-descriptions-item label="预约ID">{{ currentBooking.id.slice(0, 8) }}...</el-descriptions-item>
          <el-descriptions-item label="状态">
            <el-tag :color="bookingStatusColors[currentBooking.status]">
              {{ bookingStatusLabels[currentBooking.status] }}
            </el-tag>
          </el-descriptions-item>
          <el-descriptions-item label="工位">{{ getStationName(currentBooking.stationId) }}</el-descriptions-item>
          <el-descriptions-item label="车牌">{{ getVehiclePlate(currentBooking.vehicleId) }}</el-descriptions-item>
          <el-descriptions-item label="开始时间">{{ currentBooking.startTime }}</el-descriptions-item>
          <el-descriptions-item label="结束时间">{{ currentBooking.endTime }}</el-descriptions-item>
          <el-descriptions-item label="服务类型">{{ currentBooking.serviceType }}</el-descriptions-item>
          <el-descriptions-item label="技师">{{ currentBooking.mechanic || '-' }}</el-descriptions-item>
          <el-descriptions-item label="合并标记">{{ currentBooking.isMerged ? '是' : '否' }}</el-descriptions-item>
          <el-descriptions-item label="时长">{{ calculateDuration(currentBooking) }}小时</el-descriptions-item>
          <el-descriptions-item label="备注" :span="2">{{ currentBooking.remarks || '-' }}</el-descriptions-item>
        </el-descriptions>
      </div>
      <template #footer>
        <el-button @click="detailDialogVisible = false">关闭</el-button>
        <el-button v-if="currentBooking && currentBooking.status !== 'cancelled'" type="warning" @click="openSplitFromDetail">
          <el-icon><Scissor /></el-icon>
          拆分
        </el-button>
        <el-button v-if="currentBooking && currentBooking.status !== 'cancelled'" type="primary" @click="openEditFromDetail">
          <el-icon><Edit /></el-icon>
          编辑
        </el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑预约' : '新增预约'" width="600px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
        <el-form-item label="工位" prop="stationId">
          <el-select v-model="form.stationId" placeholder="请选择工位" style="width: 100%">
            <el-option v-for="s in activeStations" :key="s.id" :label="s.name" :value="s.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="车辆" prop="vehicleId">
          <el-select v-model="form.vehicleId" placeholder="请选择车辆" filterable style="width: 100%">
            <el-option v-for="v in store.vehicles" :key="v.id" :label="`${v.plateNumber} - ${v.brand} ${v.model}`" :value="v.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="开始时间" prop="startTime">
          <el-date-picker v-model="form.startTime" type="datetime" placeholder="选择开始时间" style="width: 100%" value-format="YYYY-MM-DD HH:mm:ss" />
        </el-form-item>
        <el-form-item label="结束时间" prop="endTime">
          <el-date-picker v-model="form.endTime" type="datetime" placeholder="选择结束时间" style="width: 100%" value-format="YYYY-MM-DD HH:mm:ss" />
        </el-form-item>
        <el-form-item label="服务类型" prop="serviceType">
          <el-select v-model="form.serviceType" style="width: 100%">
            <el-option label="常规保养" value="常规保养" />
            <el-option label="轮胎更换" value="轮胎更换" />
            <el-option label="刹车检修" value="刹车检修" />
            <el-option label="发动机维修" value="发动机维修" />
            <el-option label="钣金喷漆" value="钣金喷漆" />
            <el-option label="空调检修" value="空调检修" />
          </el-select>
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-select v-model="form.status" style="width: 100%">
            <el-option label="待服务" value="scheduled" />
            <el-option label="进行中" value="in_progress" />
            <el-option label="已完成" value="completed" />
          </el-select>
        </el-form-item>
        <el-form-item label="技师">
          <el-input v-model="form.mechanic" placeholder="请输入技师姓名" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="form.remarks" type="textarea" :rows="2" />
        </el-form-item>
        <el-form-item label="自动合并">
          <el-switch v-model="form.autoMerge" />
          <span class="tip">相邻时段同一辆车将自动合并</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="splitDialogVisible" title="拆分预约" width="400px">
      <div v-if="currentBooking" class="split-info">
        <p>当前时段：{{ currentBooking.startTime }} 至 {{ currentBooking.endTime }}</p>
        <el-form label-width="100px" style="margin-top: 16px">
          <el-form-item label="拆分时间">
            <el-date-picker
              v-model="splitTime"
              type="datetime"
              placeholder="选择拆分时间点"
              style="width: 100%"
              value-format="YYYY-MM-DD HH:mm:ss"
              :disabled-time="disabledSplitTime"
            />
          </el-form-item>
        </el-form>
        <el-alert type="info" :closable="false" style="margin-top: 12px">
          <template #title>
            将在指定时间点将预约拆分为两段
          </template>
        </el-alert>
      </div>
      <template #footer>
        <el-button @click="splitDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmSplit" :disabled="!splitTime">确认拆分</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted, nextTick } from 'vue'
import { ElMessage, type FormInstance, type FormRules } from 'element-plus'
import dayjs from 'dayjs'
import { useAppStore } from '../stores'
import { bookingApi } from '../api'
import { stationTypeLabels, bookingStatusLabels, bookingStatusColors, type Booking } from '../types'
import { ArrowLeft, ArrowRight, Calendar, Plus, Link, Scissor, Edit } from '@element-plus/icons-vue'

const store = useAppStore()

const currentDate = ref(dayjs().format('YYYY-MM-DD'))
const timeSlots = Array.from({ length: 24 }, (_, i) => i)
const bookingAreaRef = ref<HTMLElement>()

const viewMode = ref<'station' | 'mechanic'>('station')
const filterMechanic = ref('')
const filterServiceType = ref('')

const detailDialogVisible = ref(false)
const dialogVisible = ref(false)
const splitDialogVisible = ref(false)
const isEdit = ref(false)
const editId = ref('')
const currentBooking = ref<Booking | null>(null)
const splitTime = ref('')
const formRef = ref<FormInstance>()

const form = reactive({
  stationId: '',
  vehicleId: '',
  startTime: '',
  endTime: '',
  serviceType: '常规保养',
  status: 'scheduled' as const,
  mechanic: '',
  remarks: '',
  autoMerge: true
})

const dragState = reactive({
  bookingId: '',
  mode: '' as '' | 'move',
  startX: 0,
  startY: 0,
  originalStationId: '',
  originalStartTime: '',
  originalEndTime: '',
  pixelPerMs: 1
})

const resizeState = reactive({
  bookingId: '',
  edge: '' as '' | 'left' | 'right',
  startX: 0,
  originalStartTime: '',
  originalEndTime: '',
  pixelPerMs: 1
})

const validateTimeRange = (rule: any, value: any, callback: any) => {
  if (!form.startTime || !form.endTime) {
    callback()
    return
  }
  const startMs = dayjs(form.startTime).valueOf()
  const endMs = dayjs(form.endTime).valueOf()
  if (endMs <= startMs) {
    callback(new Error('结束时间必须晚于开始时间'))
  } else {
    callback()
  }
}

const rules: FormRules = {
  stationId: [{ required: true, message: '请选择工位', trigger: 'change' }],
  vehicleId: [{ required: true, message: '请选择车辆', trigger: 'change' }],
  startTime: [
    { required: true, message: '请选择开始时间', trigger: 'change' },
    { validator: validateTimeRange, trigger: 'change' }
  ],
  endTime: [
    { required: true, message: '请选择结束时间', trigger: 'change' },
    { validator: validateTimeRange, trigger: 'change' }
  ],
  serviceType: [{ required: true, message: '请选择服务类型', trigger: 'change' }],
  status: [{ required: true, message: '请选择状态', trigger: 'change' }]
}

const activeStations = computed(() => {
  return store.stations.filter(s => s.status === 'active')
})

const allMechanics = computed(() => {
  const set = new Set<string>()
  store.bookings.forEach(b => {
    if (b.mechanic) set.add(b.mechanic)
  })
  return Array.from(set)
})

const displayMechanics = computed(() => {
  let bookings = store.bookings.filter(b => {
    if (b.status === 'cancelled') return false
    const bookingStart = dayjs(b.startTime)
    const bookingEnd = dayjs(b.endTime)
    if (!(bookingEnd.isAfter(dayStart.value) && bookingStart.isBefore(dayEnd.value))) return false
    if (filterServiceType.value && b.serviceType !== filterServiceType.value) return false
    return true
  })
  const set = new Set<string>()
  bookings.forEach(b => {
    if (b.mechanic) {
      if (filterMechanic.value && b.mechanic !== filterMechanic.value) return
      set.add(b.mechanic)
    }
  })
  return Array.from(set)
})

const dayStart = computed(() => dayjs(currentDate.value).startOf('day'))
const dayEnd = computed(() => dayjs(currentDate.value).endOf('day'))
const dayDuration = computed(() => dayEnd.value.valueOf() - dayStart.value.valueOf())

function isWorkHour(hour: number) {
  return hour >= 8 && hour <= 20
}

function handleViewModeChange() {
  loadBookings()
}

function changeDate(delta: number) {
  currentDate.value = dayjs(currentDate.value).add(delta, 'day').format('YYYY-MM-DD')
  loadBookings()
}

function goToday() {
  currentDate.value = dayjs().format('YYYY-MM-DD')
  loadBookings()
}

function applyBookingFilters(b: Booking) {
  if (filterServiceType.value && b.serviceType !== filterServiceType.value) return false
  return true
}

function getStationBookings(stationId: string) {
  return store.bookings.filter(b => {
    if (b.stationId !== stationId) return false
    if (b.status === 'cancelled') return false
    const bookingStart = dayjs(b.startTime)
    const bookingEnd = dayjs(b.endTime)
    if (!(bookingEnd.isAfter(dayStart.value) && bookingStart.isBefore(dayEnd.value))) return false
    return applyBookingFilters(b)
  })
}

function getMechanicBookings(mechanic: string) {
  return store.bookings.filter(b => {
    if (b.mechanic !== mechanic) return false
    if (b.status === 'cancelled') return false
    const bookingStart = dayjs(b.startTime)
    const bookingEnd = dayjs(b.endTime)
    if (!(bookingEnd.isAfter(dayStart.value) && bookingStart.isBefore(dayEnd.value))) return false
    return applyBookingFilters(b)
  })
}

function getBookingStyle(booking: Booking) {
  const bookingStart = dayjs(booking.startTime)
  const bookingEnd = dayjs(booking.endTime)

  const displayStart = bookingStart.isBefore(dayStart.value) ? dayStart.value : bookingStart
  const displayEnd = bookingEnd.isAfter(dayEnd.value) ? dayEnd.value : bookingEnd

  const left = ((displayStart.valueOf() - dayStart.value.valueOf()) / dayDuration.value) * 100
  const width = ((displayEnd.valueOf() - displayStart.valueOf()) / dayDuration.value) * 100

  return {
    left: `${left}%`,
    width: `${Math.max(width, 2)}%`
  }
}

function getStatusClass(status: string) {
  return {
    'status-scheduled': status === 'scheduled',
    'status-in_progress': status === 'in_progress',
    'status-completed': status === 'completed'
  }
}

function getStationName(id: string) {
  return store.stationMap.get(id)?.name || '-'
}

function getVehiclePlate(id: string) {
  return store.vehicleMap.get(id)?.plateNumber || '-'
}

function formatBookingTime(booking: Booking) {
  return `${dayjs(booking.startTime).format('HH:mm')}-${dayjs(booking.endTime).format('HH:mm')}`
}

function calculateDuration(booking: Booking) {
  return ((dayjs(booking.endTime).valueOf() - dayjs(booking.startTime).valueOf()) / (1000 * 60 * 60)).toFixed(1)
}

function showBookingDetail(booking: Booking) {
  if (dragState.mode || resizeState.edge) return
  currentBooking.value = booking
  detailDialogVisible.value = true
}

function openCreateDialog() {
  isEdit.value = false
  editId.value = ''
  Object.assign(form, {
    stationId: activeStations.value[0]?.id || '',
    vehicleId: store.vehicles[0]?.id || '',
    startTime: '',
    endTime: '',
    serviceType: '常规保养',
    status: 'scheduled',
    mechanic: '',
    remarks: '',
    autoMerge: true
  })
  dialogVisible.value = true
}

function openEditFromDetail() {
  if (!currentBooking.value) return
  isEdit.value = true
  editId.value = currentBooking.value.id
  Object.assign(form, {
    stationId: currentBooking.value.stationId,
    vehicleId: currentBooking.value.vehicleId,
    startTime: currentBooking.value.startTime,
    endTime: currentBooking.value.endTime,
    serviceType: currentBooking.value.serviceType,
    status: currentBooking.value.status,
    mechanic: currentBooking.value.mechanic || '',
    remarks: currentBooking.value.remarks || '',
    autoMerge: false
  })
  detailDialogVisible.value = false
  dialogVisible.value = true
}

function openSplitFromDetail() {
  splitTime.value = ''
  detailDialogVisible.value = false
  splitDialogVisible.value = true
}

function disabledSplitTime(date: Date) {
  if (!currentBooking.value || !date) {
    return {
      disabledHours: () => [],
      disabledMinutes: () => [],
      disabledSeconds: () => []
    }
  }

  const start = dayjs(currentBooking.value.startTime)
  const end = dayjs(currentBooking.value.endTime)
  const targetDate = dayjs(date)

  const startDate = start.format('YYYY-MM-DD')
  const endDate = end.format('YYYY-MM-DD')
  const currentDate = targetDate.format('YYYY-MM-DD')

  if (currentDate < startDate || currentDate > endDate) {
    return {
      disabledHours: () => Array.from({ length: 24 }, (_, i) => i),
      disabledMinutes: () => Array.from({ length: 60 }, (_, i) => i),
      disabledSeconds: () => Array.from({ length: 60 }, (_, i) => i)
    }
  }

  const startHour = start.hour()
  const startMin = start.minute()
  const endHour = end.hour()
  const endMin = end.minute()

  const disabledHours: number[] = []
  for (let h = 0; h < 24; h++) {
    if (currentDate === startDate && currentDate === endDate) {
      if (h < startHour || h > endHour) disabledHours.push(h)
    } else if (currentDate === startDate) {
      if (h < startHour) disabledHours.push(h)
    } else if (currentDate === endDate) {
      if (h > endHour) disabledHours.push(h)
    }
  }

  const disabledMinutes = (hour: number): number[] => {
    const result: number[] = []
    for (let m = 0; m < 60; m++) {
      if (currentDate === startDate && currentDate === endDate) {
        if (hour === startHour && m <= startMin) result.push(m)
        else if (hour === endHour && m >= endMin) result.push(m)
      } else if (currentDate === startDate) {
        if (hour === startHour && m <= startMin) result.push(m)
      } else if (currentDate === endDate) {
        if (hour === endHour && m >= endMin) result.push(m)
      }
    }
    return result
  }

  return {
    disabledHours: () => disabledHours,
    disabledMinutes,
    disabledSeconds: () => [0]
  }
}

function handleBlockMouseDown(e: MouseEvent, booking: Booking) {
  if (booking.status === 'cancelled') return
  if (viewMode.value !== 'station') return
  if ((e.target as HTMLElement).classList.contains('resize-handle')) return

  const area = e.currentTarget?.parentElement
  if (!area) return
  const areaRect = area.getBoundingClientRect()
  const pixelPerMs = areaRect.width / dayDuration.value

  Object.assign(dragState, {
    bookingId: booking.id,
    mode: 'move',
    startX: e.clientX,
    startY: e.clientY,
    originalStationId: booking.stationId,
    originalStartTime: booking.startTime,
    originalEndTime: booking.endTime,
    pixelPerMs
  })
}

function handleResizeStart(e: MouseEvent, booking: Booking, edge: 'left' | 'right') {
  if (booking.status === 'cancelled') return
  const area = (e.currentTarget as HTMLElement).parentElement?.parentElement
  if (!area) return
  const areaRect = area.getBoundingClientRect()
  const pixelPerMs = areaRect.width / dayDuration.value

  Object.assign(resizeState, {
    bookingId: booking.id,
    edge,
    startX: e.clientX,
    originalStartTime: booking.startTime,
    originalEndTime: booking.endTime,
    pixelPerMs
  })
}

async function handleMouseMove(e: MouseEvent) {
  if (!dragState.mode && !resizeState.edge) return

  if (dragState.mode === 'move' && dragState.bookingId) {
    const dx = e.clientX - dragState.startX
    const dy = e.clientY - dragState.startY

    const originalStart = dayjs(dragState.originalStartTime)
    const originalEnd = dayjs(dragState.originalEndTime)
    const durationMs = originalEnd.valueOf() - originalStart.valueOf()

    const snapMinutes = 30
    let deltaMs = Math.round((dx / dragState.pixelPerMs) / (snapMinutes * 60 * 1000)) * (snapMinutes * 60 * 1000)

    const newStart = originalStart.add(deltaMs, 'ms')
    const newEnd = newStart.add(durationMs, 'ms')

    const targetBooking = store.bookings.find(b => b.id === dragState.bookingId)
    if (targetBooking) {
      targetBooking.startTime = newStart.format('YYYY-MM-DD HH:mm:ss')
      targetBooking.endTime = newEnd.format('YYYY-MM-DD HH:mm:ss')

      const rowEl = (e.target as HTMLElement).closest('.station-row') as HTMLElement | null
      if (rowEl) {
        const newStationId = rowEl.dataset.stationId
        if (newStationId) {
          targetBooking.stationId = newStationId
        }
      }
    }
  }

  if (resizeState.edge && resizeState.bookingId) {
    const dx = e.clientX - resizeState.startX
    const snapMinutes = 30
    let deltaMs = Math.round((dx / resizeState.pixelPerMs) / (snapMinutes * 60 * 1000)) * (snapMinutes * 60 * 1000)

    const targetBooking = store.bookings.find(b => b.id === resizeState.bookingId)
    if (targetBooking) {
      if (resizeState.edge === 'left') {
        const originalStart = dayjs(resizeState.originalStartTime)
        const newStart = originalStart.add(deltaMs, 'ms')
        const endTime = dayjs(resizeState.originalEndTime)
        if (newStart.valueOf() >= endTime.valueOf()) return
        targetBooking.startTime = newStart.format('YYYY-MM-DD HH:mm:ss')
      } else {
        const originalEnd = dayjs(resizeState.originalEndTime)
        const newEnd = originalEnd.add(deltaMs, 'ms')
        const startTime = dayjs(resizeState.originalStartTime)
        if (newEnd.valueOf() <= startTime.valueOf()) return
        targetBooking.endTime = newEnd.format('YYYY-MM-DD HH:mm:ss')
      }
    }
  }
}

async function handleMouseUp() {
  if (dragState.mode === 'move' && dragState.bookingId) {
    const booking = store.bookings.find(b => b.id === dragState.bookingId)
    if (booking) {
      try {
        const changedStation = booking.stationId !== dragState.originalStationId
        const changedTime = booking.startTime !== dragState.originalStartTime || booking.endTime !== dragState.originalEndTime
        if (changedStation || changedTime) {
          await bookingApi.update(booking.id, {
            stationId: booking.stationId,
            startTime: booking.startTime,
            endTime: booking.endTime
          })
          ElMessage.success('调整成功')
        }
      } catch (e: any) {
        booking.stationId = dragState.originalStationId
        booking.startTime = dragState.originalStartTime
        booking.endTime = dragState.originalEndTime
        ElMessage.error(e.message || '目标工位该时段已被占用')
      }
    }
    Object.assign(dragState, { bookingId: '', mode: '', startX: 0, startY: 0 })
  }

  if (resizeState.edge && resizeState.bookingId) {
    const booking = store.bookings.find(b => b.id === resizeState.bookingId)
    if (booking) {
      try {
        const changed = booking.startTime !== resizeState.originalStartTime || booking.endTime !== resizeState.originalEndTime
        if (changed) {
          await bookingApi.update(booking.id, {
            startTime: booking.startTime,
            endTime: booking.endTime
          })
          ElMessage.success('时间调整成功')
        }
      } catch (e: any) {
        booking.startTime = resizeState.originalStartTime
        booking.endTime = resizeState.originalEndTime
        ElMessage.error(e.message || '调整失败，该时段已被占用')
      }
    }
    Object.assign(resizeState, { bookingId: '', edge: '', startX: 0 })
  }
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (valid) {
      try {
        if (isEdit.value) {
          await bookingApi.update(editId.value, form)
          ElMessage.success('更新成功')
        } else {
          await bookingApi.create(form)
          ElMessage.success('创建成功')
        }
        dialogVisible.value = false
        await loadBookings()
      } catch (e: any) {
        ElMessage.error(e.message || '操作失败')
      }
    }
  })
}

async function confirmSplit() {
  if (!currentBooking.value || !splitTime.value) return

  try {
    await bookingApi.split(currentBooking.value.id, splitTime.value)
    ElMessage.success('拆分成功')
    splitDialogVisible.value = false
    currentBooking.value = null
    await loadBookings()
  } catch (e: any) {
    ElMessage.error(e.message || '拆分失败')
  }
}

async function loadBookings() {
  const startDate = dayjs(currentDate.value).startOf('day').format('YYYY-MM-DD HH:mm:ss')
  const endDate = dayjs(currentDate.value).endOf('day').format('YYYY-MM-DD HH:mm:ss')
  await store.loadBookings({ startDate, endDate })
}

onMounted(() => {
  store.loadStations()
  store.loadVehicles()
  loadBookings()
})
</script>

<style scoped>
.card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.title {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
}

.header-actions {
  display: flex;
  align-items: center;
}

.schedule-container {
  border: 1px solid #e4e7ed;
  border-radius: 4px;
  overflow: hidden;
  user-select: none;
}

.time-header {
  display: flex;
  background: #f5f7fa;
  border-bottom: 1px solid #e4e7ed;
  position: sticky;
  top: 0;
  z-index: 10;
}

.station-label {
  width: 120px;
  min-width: 120px;
  padding: 12px;
  text-align: center;
  font-weight: 600;
  color: #303133;
  border-right: 1px solid #e4e7ed;
  background: #fafafa;
}

.time-slots {
  display: flex;
  flex: 1;
  position: relative;
}

.time-slot {
  flex: 1;
  min-width: 60px;
  padding: 8px 0;
  text-align: center;
  font-size: 12px;
  color: #909399;
  border-left: 1px solid #e4e7ed;
}

.time-slot.work-hour {
  color: #303133;
  font-weight: 500;
}

.schedule-body {
  position: relative;
}

.station-row {
  display: flex;
  border-bottom: 1px solid #e4e7ed;
}

.station-row:last-child {
  border-bottom: none;
}

.station-cell {
  width: 120px;
  min-width: 120px;
  padding: 16px 12px;
  text-align: center;
  border-right: 1px solid #e4e7ed;
  background: #fafafa;
}

.station-name {
  font-weight: 600;
  color: #303133;
  font-size: 14px;
}

.station-type {
  font-size: 12px;
  color: #909399;
  margin-top: 4px;
}

.booking-area {
  flex: 1;
  position: relative;
  height: 80px;
  background:
    repeating-linear-gradient(
      to right,
      transparent,
      transparent calc(100% / 24 - 1px),
      #e4e7ed calc(100% / 24 - 1px),
      #e4e7ed calc(100% / 24)
    );
}

.booking-block {
  position: absolute;
  top: 8px;
  bottom: 8px;
  border-radius: 4px;
  padding: 0;
  cursor: grab;
  transition: transform 0.1s, box-shadow 0.1s;
  overflow: hidden;
  min-width: 60px;
  z-index: 1;
  display: flex;
}

.booking-block:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
  z-index: 5;
}

.booking-block.is-dragging {
  cursor: grabbing;
  opacity: 0.85;
  transform: scale(1.02);
  z-index: 20;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.25);
}

.booking-content {
  padding: 6px 8px;
  flex: 1;
  min-width: 0;
  position: relative;
}

.resize-handle {
  width: 6px;
  cursor: ew-resize;
  position: relative;
  z-index: 2;
  flex-shrink: 0;
}

.resize-handle:hover {
  background: rgba(255, 255, 255, 0.3);
}

.resize-handle-left {
  border-radius: 4px 0 0 4px;
}

.resize-handle-right {
  border-radius: 0 4px 4px 0;
}

.booking-block.status-scheduled {
  background: linear-gradient(135deg, #f0b429, #e6a23c);
  color: #fff;
}

.booking-block.status-in_progress {
  background: linear-gradient(135deg, #66b1ff, #409eff);
  color: #fff;
}

.booking-block.status-completed {
  background: linear-gradient(135deg, #85ce61, #67c23a);
  color: #fff;
}

.booking-block.is-merged {
  border: 2px dashed #fff;
  outline: 2px solid rgba(255, 255, 255, 0.5);
}

.booking-plate {
  font-size: 12px;
  font-weight: 700;
  background: rgba(0, 0, 0, 0.2);
  padding: 1px 6px;
  border-radius: 3px;
  display: inline-block;
  margin-bottom: 2px;
}

.booking-time {
  font-size: 11px;
  opacity: 0.95;
}

.booking-service {
  font-size: 11px;
  opacity: 0.9;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.booking-mechanic, .booking-station {
  font-size: 10px;
  opacity: 0.85;
  background: rgba(0, 0, 0, 0.15);
  padding: 0 4px;
  border-radius: 2px;
  display: inline-block;
  margin-top: 2px;
}

.merge-icon {
  position: absolute;
  top: 4px;
  right: 4px;
  font-size: 14px;
  opacity: 0.8;
}

.legend {
  display: flex;
  gap: 24px;
  margin-top: 16px;
  padding: 12px 16px;
  background: #f5f7fa;
  border-radius: 4px;
  align-items: center;
  flex-wrap: wrap;
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #606266;
}

.legend-tip {
  color: #409eff;
  font-size: 12px;
}

.legend-color {
  width: 16px;
  height: 16px;
  border-radius: 3px;
}

.legend-color.scheduled { background: #e6a23c; }
.legend-color.in_progress { background: #409eff; }
.legend-color.completed { background: #67c23a; }
.legend-color.merged { background: repeating-linear-gradient(45deg, #409eff, #409eff 3px, #fff 3px, #fff 6px); border: 1px solid #409eff; }

.tip {
  color: #909399;
  font-size: 13px;
  margin-left: 8px;
}

.booking-detail {
  margin-bottom: 16px;
}

.split-info p {
  margin: 8px 0;
  color: #606266;
}
</style>
