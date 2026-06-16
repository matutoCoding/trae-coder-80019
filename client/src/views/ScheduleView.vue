<template>
  <div class="schedule-view">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span class="title">工位排期</span>
          <div class="header-actions">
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

      <div class="schedule-container">
        <div class="time-header">
          <div class="station-label">工位</div>
          <div class="time-slots">
            <div v-for="hour in timeSlots" :key="hour" class="time-slot" :class="{ 'work-hour': isWorkHour(hour) }">
              {{ String(hour).padStart(2, '0') }}:00
            </div>
          </div>
        </div>

        <div class="schedule-body">
          <div v-for="station in activeStations" :key="station.id" class="station-row">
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
                :class="{ 'is-merged': booking.isMerged, ...getStatusClass(booking.status) }"
                @click="showBookingDetail(booking)"
              >
                <div class="booking-plate">{{ getVehiclePlate(booking.vehicleId) }}</div>
                <div class="booking-time">{{ formatBookingTime(booking) }}</div>
                <div class="booking-service">{{ booking.serviceType }}</div>
                <el-icon v-if="booking.isMerged" class="merge-icon"><Link /></el-icon>
              </div>
            </div>
          </div>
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
              :disabled-date="disabledSplitDate"
            />
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="splitDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmSplit" :disabled="!splitTime">确认拆分</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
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

const rules: FormRules = {
  stationId: [{ required: true, message: '请选择工位', trigger: 'change' }],
  vehicleId: [{ required: true, message: '请选择车辆', trigger: 'change' }],
  startTime: [{ required: true, message: '请选择开始时间', trigger: 'change' }],
  endTime: [{ required: true, message: '请选择结束时间', trigger: 'change' }],
  serviceType: [{ required: true, message: '请选择服务类型', trigger: 'change' }],
  status: [{ required: true, message: '请选择状态', trigger: 'change' }]
}

const activeStations = computed(() => {
  return store.stations.filter(s => s.status === 'active')
})

const dayStart = computed(() => dayjs(currentDate.value).startOf('day'))
const dayEnd = computed(() => dayjs(currentDate.value).endOf('day'))
const dayDuration = computed(() => dayEnd.value.valueOf() - dayStart.value.valueOf())

function isWorkHour(hour: number) {
  return hour >= 8 && hour <= 20
}

function changeDate(delta: number) {
  currentDate.value = dayjs(currentDate.value).add(delta, 'day').format('YYYY-MM-DD')
  loadBookings()
}

function goToday() {
  currentDate.value = dayjs().format('YYYY-MM-DD')
  loadBookings()
}

function getStationBookings(stationId: string) {
  return store.bookings.filter(b => {
    if (b.stationId !== stationId) return false
    if (b.status === 'cancelled') return false
    const bookingStart = dayjs(b.startTime)
    const bookingEnd = dayjs(b.endTime)
    return bookingEnd.isAfter(dayStart.value) && bookingStart.isBefore(dayEnd.value)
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

function disabledSplitDate(date: Date) {
  if (!currentBooking.value) return true
  const start = dayjs(currentBooking.value.startTime).valueOf()
  const end = dayjs(currentBooking.value.endTime).valueOf()
  const target = date.getTime()
  return target <= start || target >= end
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
  padding: 6px 8px;
  cursor: pointer;
  transition: all 0.2s;
  overflow: hidden;
  min-width: 60px;
  z-index: 1;
}

.booking-block:hover {
  transform: scale(1.02);
  z-index: 5;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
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
}

.legend-item {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 13px;
  color: #606266;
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
