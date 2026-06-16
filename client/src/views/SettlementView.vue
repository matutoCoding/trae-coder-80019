<template>
  <div class="settlement-view">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span class="title">工时费结算</span>
          <div class="header-actions">
            <el-date-picker
              v-model="dateRange"
              type="month"
              format="YYYY年MM月"
              value-format="YYYY-MM"
              style="width: 160px; margin-right: 12px"
            />
            <el-select v-model="filterStatus" placeholder="状态筛选" style="width: 120px; margin-right: 12px" clearable @change="loadSettlements">
              <el-option label="未结算" value="unsettled" />
              <el-option label="已结算" value="settled" />
            </el-select>
            <el-button type="success" @click="openCreateDialog">
              <el-icon><Plus /></el-icon>
              生成结算单
            </el-button>
          </div>
        </div>
      </template>

      <el-row :gutter="16" style="margin-bottom: 20px">
        <el-col :span="6">
          <div class="stat-card">
            <div class="stat-label">结算单数</div>
            <div class="stat-value">{{ settlementStats.totalCount }}</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card success">
            <div class="stat-label">已结算</div>
            <div class="stat-value">{{ settlementStats.settledCount }}</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card warning">
            <div class="stat-label">待结算</div>
            <div class="stat-value">{{ settlementStats.unsettledCount }}</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card primary">
            <div class="stat-label">总金额</div>
            <div class="stat-value">¥{{ settlementStats.totalAmount.toFixed(2) }}</div>
          </div>
        </el-col>
      </el-row>

      <el-row :gutter="16" style="margin-bottom: 20px">
        <el-col :span="8">
          <div class="sub-stat">
            <div class="sub-label">总工时时长</div>
            <div class="sub-value">{{ settlementStats.totalHours.toFixed(1) }} 小时</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="sub-stat">
            <div class="sub-label">工时费总计</div>
            <div class="sub-value">¥{{ settlementStats.totalLaborCost.toFixed(2) }}</div>
          </div>
        </el-col>
        <el-col :span="8">
          <div class="sub-stat">
            <div class="sub-label">材料费总计</div>
            <div class="sub-value">¥{{ settlementStats.totalMaterialCost.toFixed(2) }}</div>
          </div>
        </el-col>
      </el-row>

      <el-table :data="store.settlements" v-loading="store.loading">
        <el-table-column prop="id" label="结算单号" width="100" show-overflow-tooltip />
        <el-table-column label="工位" width="120">
          <template #default="{ row }">
            {{ getStationName(row.stationId) }}
          </template>
        </el-table-column>
        <el-table-column label="车辆" width="120">
          <template #default="{ row }">
            <span class="plate-tag">{{ getVehiclePlate(row.vehicleId) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="服务时段">
          <template #default="{ row }">
            <div>{{ formatTime(row.startTime) }}</div>
            <div class="time-end">至 {{ formatTime(row.endTime) }}</div>
          </template>
        </el-table-column>
        <el-table-column label="工时" width="100">
          <template #default="{ row }">{{ row.totalHours }}h</template>
        </el-table-column>
        <el-table-column label="费率" width="100">
          <template #default="{ row }">¥{{ row.hourlyRate }}/h</template>
        </el-table-column>
        <el-table-column label="工时费" width="110">
          <template #default="{ row }">¥{{ row.laborCost.toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="材料费" width="110">
          <template #default="{ row }">¥{{ (row.materialCost || 0).toFixed(2) }}</template>
        </el-table-column>
        <el-table-column label="总金额" width="120">
          <template #default="{ row }">
            <span class="total-amount">¥{{ row.totalAmount.toFixed(2) }}</span>
          </template>
        </el-table-column>
        <el-table-column label="状态" width="100">
          <template #default="{ row }">
            <el-tag :type="row.status === 'settled' ? 'success' : 'warning'" size="small">
              {{ row.status === 'settled' ? '已结算' : '未结算' }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column label="结算人" width="100">
          <template #default="{ row }">{{ row.settledBy || '-' }}</template>
        </el-table-column>
        <el-table-column label="结算时间" width="180">
          <template #default="{ row }">{{ row.settledAt || '-' }}</template>
        </el-table-column>
        <el-table-column label="操作" width="120" fixed="right">
          <template #default="{ row }">
            <el-button
              v-if="row.status === 'unsettled'"
              type="success"
              link
              size="small"
              @click="handleSettle(row)"
            >
              结算
            </el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-empty v-if="store.settlements.length === 0 && !store.loading" description="暂无结算数据" />
    </el-card>

    <el-dialog v-model="createDialogVisible" title="生成结算单" width="500px">
      <el-form :model="createForm" :rules="createRules" ref="createFormRef" label-width="100px">
        <el-form-item label="关联预约" prop="bookingId">
          <el-select v-model="createForm.bookingId" placeholder="请选择预约" filterable style="width: 100%">
            <el-option
              v-for="b in availableBookings" :key="b.id"
              :label="getVehiclePlate(b.vehicleId) + ' - ' + b.serviceType"
              :value="b.id"
            />
          </el-select>
        </el-form-item>
        <el-form-item label="材料费">
          <el-input-number v-model="createForm.materialCost" :min="0" :precision="2" style="width: 100%" />
          <div class="form-tip">工时费将根据预约时段和工位费率自动计算</div>
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="createDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitCreate">生成结算单</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import dayjs from 'dayjs'
import { useAppStore } from '../stores'
import { settlementApi, bookingApi } from '../api'
import type { Settlement, Booking } from '../types'
import { Plus } from '@element-plus/icons-vue'

const store = useAppStore()

const dateRange = ref(dayjs().format('YYYY-MM'))
const filterStatus = ref('')
const createDialogVisible = ref(false)
const availableBookings = ref<Booking[]>([])
const createFormRef = ref<FormInstance>()

const settlementStats = ref({
  totalCount: 0,
  settledCount: 0,
  unsettledCount: 0,
  totalLaborCost: 0,
  totalMaterialCost: 0,
  totalAmount: 0,
  totalHours: 0
})

const createForm = reactive({
  bookingId: '',
  materialCost: 0
})

const createRules: FormRules = {
  bookingId: [{ required: true, message: '请选择预约', trigger: 'change' }]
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

function openCreateDialog() {
  createForm.bookingId = ''
  createForm.materialCost = 0
  createDialogVisible.value = true
  loadAvailableBookings()
}

async function loadAvailableBookings() {
  const bookings = await bookingApi.list({ status: 'completed' })
  const settledBookingIds = store.settlements.map(s => s.bookingId)
  availableBookings.value = (bookings as Booking[]).filter(b => !settledBookingIds.includes(b.id))
}

async function submitCreate() {
  if (!createFormRef.value) return
  await createFormRef.value.validate(async (valid) => {
    if (valid) {
      try {
        await settlementApi.create(createForm.bookingId, createForm.materialCost)
        ElMessage.success('结算单生成成功')
        createDialogVisible.value = false
        await loadSettlements()
        await loadStats()
      } catch (e: any) {
        ElMessage.error(e.message || '生成失败')
      }
    }
  })
}

async function handleSettle(settlement: Settlement) {
  try {
    const msg = '确定结算该单据吗？总金额 ¥' + settlement.totalAmount.toFixed(2)
    await ElMessageBox.confirm(msg, '确认结算', {
      type: 'info'
    })
    await settlementApi.settle(settlement.id, '管理员')
    ElMessage.success('结算成功')
    await loadSettlements()
    await loadStats()
  } catch (e: any) {
    if (e !== 'cancel') {
      ElMessage.error(e.message || '结算失败')
    }
  }
}

async function loadSettlements() {
  const params: any = {}
  if (dateRange.value) {
    params.startDate = dayjs(dateRange.value).startOf('month').format('YYYY-MM-DD HH:mm:ss')
    params.endDate = dayjs(dateRange.value).endOf('month').format('YYYY-MM-DD HH:mm:ss')
  }
  if (filterStatus.value) params.status = filterStatus.value
  await store.loadSettlements(params)
}

async function loadStats() {
  const params: any = {}
  if (dateRange.value) {
    params.startDate = dayjs(dateRange.value).startOf('month').format('YYYY-MM-DD HH:mm:ss')
    params.endDate = dayjs(dateRange.value).endOf('month').format('YYYY-MM-DD HH:mm:ss')
  }
  const data = await settlementApi.stats(params)
  settlementStats.value = data as any
}

onMounted(async () => {
  await store.loadStations()
  await store.loadVehicles()
  await loadSettlements()
  await loadStats()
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

.stat-card {
  padding: 20px;
  border-radius: 8px;
  text-align: center;
  background: linear-gradient(135deg, #667eea, #764ba2);
  color: #fff;
}

.stat-card.success {
  background: linear-gradient(135deg, #11998e, #38ef7d);
}

.stat-card.warning {
  background: linear-gradient(135deg, #f093fb, #f5576c);
}

.stat-card.primary {
  background: linear-gradient(135deg, #4facfe, #00f2fe);
}

.stat-label {
  font-size: 13px;
  opacity: 0.9;
  margin-bottom: 8px;
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
}

.sub-stat {
  background: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  padding: 16px;
  text-align: center;
}

.sub-label {
  color: #909399;
  font-size: 13px;
  margin-bottom: 8px;
}

.sub-value {
  color: #303133;
  font-size: 20px;
  font-weight: 600;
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

.total-amount {
  color: #f56c6c;
  font-weight: 700;
  font-size: 15px;
}

.form-tip {
  color: #909399;
  font-size: 12px;
  margin-top: 8px;
}
</style>
