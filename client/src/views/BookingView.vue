<template>
  <div class="booking-view">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span class="title">预约管理</span>
          <div class="header-actions">
            <el-select v-model="filterStatus" placeholder="状态筛选" style="width: 120px; margin-right: 12px" clearable @change="loadBookings">
              <el-option label="待服务" value="scheduled" />
              <el-option label="进行中" value="in_progress" />
              <el-option label="已完成" value="completed" />
              <el-option label="已取消" value="cancelled" />
            </el-select>
            <el-select v-model="filterStation" placeholder="工位筛选" style="width: 140px; margin-right: 12px" clearable @change="loadBookings">
              <el-option v-for="s in store.stations" :key="s.id" :label="s.name" :value="s.id" />
            </el-select>
            <el-button type="primary" @click="openCreateDialog">
              <el-icon><Plus /></el-icon>
              新增预约
            </el-button>
          </div>
        </div>
      </template>

      <el-table :data="store.bookings" v-loading="store.loading" @selection-change="handleSelectionChange">
        <el-table-column type="selection" width="50" :selectable="isMergeable" />
        <el-table-column prop="id" label="ID" width="80" show-overflow-tooltip />
        <el-table-column label="工位" width="120">
          <template #default="{ row }">
            {{ getStationName(row.stationId) }}
          </template>
        </el-table-column>
        <el-table-column label="车辆" width="140">
          <template #default="{ row }">
            <span class="plate-tag">{{ getVehiclePlate(row.vehicleId) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="时段">
          <template #default="{ row }">
            <div>{{ formatTime(row.startTime) }}</div>
            <div class="time-end">至 {{ formatTime(row.endTime) }}</div>
          </template>
        </el-table-column>
        <el-table-column prop="serviceType" label="服务类型" width="120" />
        <el-table-column prop="mechanic" label="技师" width="100" />
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :color="bookingStatusColors[row.status]">
              {{ bookingStatusLabels[row.status] }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="合并标记" width="80">
          <template #default="{ row }">
            <el-tag v-if="row.isMerged" type="warning" size="small">已合并</el-tag>
            <span v-else class="text-grey">-</span>
          </template>
        </el-table-column>
        <el-table-column label="操作" width="240" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="openEditDialog(row)">编辑</el-button>
            <el-button v-if="row.status !== 'cancelled'" type="warning" link @click="openSplitDialog(row)">拆分</el-button>
            <el-button v-if="row.status !== 'cancelled'" type="danger" link @click="handleCancel(row)">取消</el-button>
          </template>
        </el-table-column>
      </el-table>

      <div v-if="selectedBookings.length >= 2" class="merge-bar">
        <span>已选择 {{ selectedBookings.length }} 个预约</span>
        <el-button type="primary" @click="handleMerge">合并选中预约</el-button>
        <el-button @click="selectedBookings = []">取消选择</el-button>
      </div>

      <el-empty v-if="store.bookings.length === 0 && !store.loading" description="暂无预约数据" />
    </el-card>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑预约' : '新增预约'" width="600px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
        <el-form-item label="工位" prop="stationId">
          <el-select v-model="form.stationId" placeholder="请选择工位" style="width: 100%">
            <el-option v-for="s in store.stations.filter(s => s.status === 'active')" :key="s.id" :label="s.name" :value="s.id" />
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
          <el-select v-model="form.serviceType" placeholder="请选择服务类型" style="width: 100%">
            <el-option label="常规保养" value="常规保养" />
            <el-option label="轮胎更换" value="轮胎更换" />
            <el-option label="刹车检修" value="刹车检修" />
            <el-option label="发动机维修" value="发动机维修" />
            <el-option label="钣金喷漆" value="钣金喷漆" />
            <el-option label="空调检修" value="空调检修" />
            <el-option label="故障诊断" value="故障诊断" />
            <el-option label="其他" value="其他" />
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
          <el-input v-model="form.remarks" type="textarea" :rows="2" placeholder="请输入备注" />
        </el-form-item>
        <el-form-item label="自动合并">
          <el-switch v-model="form.autoMerge" />
          <span class="tip">相邻时段同一辆车的预约将自动合并</span>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="splitDialogVisible" title="拆分预约" width="400px">
      <div v-if="splitBooking" class="split-info">
        <p>当前时段：{{ formatTime(splitBooking.startTime) }} 至 {{ formatTime(splitBooking.endTime) }}</p>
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
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import dayjs from 'dayjs'
import { useAppStore } from '../stores'
import { bookingApi } from '../api'
import { bookingStatusLabels, bookingStatusColors, type Booking } from '../types'
import { Plus } from '@element-plus/icons-vue'

const store = useAppStore()

const dialogVisible = ref(false)
const splitDialogVisible = ref(false)
const isEdit = ref(false)
const editId = ref('')
const filterStatus = ref('')
const filterStation = ref('')
const selectedBookings = ref<Booking[]>([])
const splitBooking = ref<Booking | null>(null)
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

function getStationName(id: string) {
  return store.stationMap.get(id)?.name || '-'
}

function getVehiclePlate(id: string) {
  return store.vehicleMap.get(id)?.plateNumber || '-'
}

function formatTime(time: string) {
  return dayjs(time).format('MM-DD HH:mm')
}

function isMergeable(row: Booking) {
  return row.status !== 'cancelled' && !row.isMerged
}

function handleSelectionChange(selection: Booking[]) {
  selectedBookings.value = selection
}

function disabledSplitTime(date: Date) {
  if (!splitBooking.value || !date) {
    return {
      disabledHours: () => [],
      disabledMinutes: () => [],
      disabledSeconds: () => []
    }
  }

  const start = dayjs(splitBooking.value.startTime)
  const end = dayjs(splitBooking.value.endTime)
  const targetDate = dayjs(date)

  const startDate = start.format('YYYY-MM-DD')
  const endDate = end.format('YYYY-MM-DD')
  const currentDate = targetDate.format('YYYY-MM-DD')

  const disabledDates = (d: Date) => {
    const df = dayjs(d).format('YYYY-MM-DD')
    return df < startDate || df > endDate
  }

  if (disabledDates(date)) {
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

function openCreateDialog() {
  isEdit.value = false
  editId.value = ''
  Object.assign(form, {
    stationId: '',
    vehicleId: '',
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

function openEditDialog(booking: Booking) {
  isEdit.value = true
  editId.value = booking.id
  Object.assign(form, {
    stationId: booking.stationId,
    vehicleId: booking.vehicleId,
    startTime: booking.startTime,
    endTime: booking.endTime,
    serviceType: booking.serviceType,
    status: booking.status,
    mechanic: booking.mechanic || '',
    remarks: booking.remarks || '',
    autoMerge: false
  })
  dialogVisible.value = true
}

function openSplitDialog(booking: Booking) {
  splitBooking.value = booking
  splitTime.value = ''
  splitDialogVisible.value = true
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

async function handleCancel(booking: Booking) {
  try {
    await ElMessageBox.confirm(`确定要取消该预约吗？`, '确认取消', {
      type: 'warning'
    })
    await bookingApi.update(booking.id, { status: 'cancelled' })
    ElMessage.success('取消成功')
    await loadBookings()
  } catch (e: any) {
    if (e !== 'cancel') {
      ElMessage.error(e.message || '操作失败')
    }
  }
}

async function handleMerge() {
  if (selectedBookings.value.length < 2) {
    ElMessage.warning('请至少选择两个预约')
    return
  }

  const ids = selectedBookings.value.map(b => b.id)
  try {
    await ElMessageBox.confirm(`确定合并选中的 ${ids.length} 个预约吗？`, '确认合并', {
      type: 'info'
    })
    await bookingApi.merge(ids)
    ElMessage.success('合并成功')
    selectedBookings.value = []
    await loadBookings()
  } catch (e: any) {
    if (e !== 'cancel') {
      ElMessage.error(e.message || '合并失败')
    }
  }
}

async function confirmSplit() {
  if (!splitBooking.value || !splitTime.value) return

  try {
    await bookingApi.split(splitBooking.value.id, splitTime.value)
    ElMessage.success('拆分成功')
    splitDialogVisible.value = false
    await loadBookings()
  } catch (e: any) {
    ElMessage.error(e.message || '拆分失败')
  }
}

async function loadBookings() {
  const params: any = {}
  if (filterStatus.value) params.status = filterStatus.value
  if (filterStation.value) params.stationId = filterStation.value
  await store.loadBookings(params)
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

.time-end {
  color: #909399;
  font-size: 13px;
}

.plate-tag {
  background: linear-gradient(135deg, #1e3a8a, #1e40af);
  color: #fff;
  padding: 2px 8px;
  border-radius: 4px;
  font-size: 12px;
  font-weight: 600;
}

.text-grey {
  color: #c0c4cc;
}

.merge-bar {
  background: #ecf5ff;
  border: 1px solid #d9ecff;
  border-radius: 4px;
  padding: 12px 16px;
  margin-top: 16px;
  display: flex;
  align-items: center;
  gap: 12px;
}

.tip {
  color: #909399;
  font-size: 13px;
  margin-left: 8px;
}

.split-info p {
  margin: 8px 0;
  color: #606266;
}
</style>
