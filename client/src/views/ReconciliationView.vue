<template>
  <div class="reconciliation-view">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span class="title">双向对账</span>
          <div class="header-actions">
            <el-date-picker
              v-model="currentDate"
              type="date"
              format="YYYY年MM月DD日"
              value-format="YYYY-MM-DD"
              style="width: 160px; margin-right: 12px"
            />
            <el-button type="primary" @click="performReconciliation">
              <el-icon><Refresh /></el-icon>
              执行对账
            </el-button>
          </div>
        </div>
      </template>

      <el-row :gutter="16" style="margin-bottom: 20px">
        <el-col :span="6">
          <div class="stat-card total">
            <div class="stat-label">对账总数</div>
            <div class="stat-value">{{ stats.total }}</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card matched">
            <div class="stat-label">已匹配</div>
            <div class="stat-value">{{ stats.matched }}</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card unmatched">
            <div class="stat-label">待核对</div>
            <div class="stat-value">{{ stats.unmatched }}</div>
          </div>
        </el-col>
        <el-col :span="6">
          <div class="stat-card reconciled">
            <div class="stat-label">已处理</div>
            <div class="stat-value">{{ stats.reconciled }}</div>
          </div>
        </el-col>
      </el-row>

      <el-alert
        v-if="stats.unmatched > 0"
        type="warning"
        :closable="false"
        style="margin-bottom: 16px"
      >
        <template #title>
          存在 {{ stats.unmatched }} 条差异记录，差异总额 ¥{{ stats.totalDiff.toFixed(2) }}，请人工核对处理
        </template>
      </el-alert>

      <el-tabs v-model="activeTab" style="margin-top: 16px">
        <el-tab-pane label="对账记录" name="records">
          <div class="filter-bar">
            <el-select v-model="filterStatus" placeholder="状态筛选" style="width: 120px" clearable @change="loadReconciliation">
              <el-option label="已匹配" value="matched" />
              <el-option label="待核对" value="unmatched" />
              <el-option label="已处理" value="reconciled" />
            </el-select>
            <el-button
              v-if="selectedRecords.length > 0"
              type="primary"
              style="margin-left: 12px"
              @click="openBatchDialog"
            >
              批量处理（{{ selectedRecords.length }}）
            </el-button>
            <el-button
              v-if="selectedRecords.length > 0"
              style="margin-left: 8px"
              @click="clearSelection"
            >
              取消选择
            </el-button>
          </div>
          <el-table
            :data="filteredRecords"
            v-loading="store.loading"
            ref="tableRef"
            @selection-change="handleSelectionChange"
          >
            <el-table-column v-if="filterStatus === 'unmatched' || !filterStatus" type="selection" width="50" :selectable="isSelectable" />
            <el-table-column label="日期" width="120">
              <template #default="{ row }">{{ row.date }}</template>
            </el-table-column>
            <el-table-column label="平台流水" width="140">
              <template #default="{ row }">
                <span v-if="row.platformTxId" class="tx-no">{{ row.platformAmount > 0 ? '¥' + row.platformAmount.toFixed(2) : '-' }}</span>
                <span v-else class="missing">缺失</span>
              </template>
            </el-table-column>
            <el-table-column label="门店记账" width="140">
              <template #default="{ row }">
                <span v-if="row.storeTxId" class="tx-no">{{ row.storeAmount > 0 ? '¥' + row.storeAmount.toFixed(2) : '-' }}</span>
                <span v-else class="missing">缺失</span>
              </template>
            </el-table-column>
            <el-table-column label="差异金额" width="120">
              <template #default="{ row }">
                <span v-if="row.diffAmount > 0" class="diff-amount">
                  ¥{{ row.diffAmount.toFixed(2) }}
                </span>
                <span v-else>-</span>
              </template>
            </el-table-column>
            <el-table-column label="差异类型" width="120">
              <template #default="{ row }">
                <el-tag v-if="row.diffType" type="danger" size="small">
                  {{ diffTypeLabels[row.diffType] }}
                </el-tag>
                <span v-else>-</span>
              </template>
            </el-table-column>
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag :color="reconciliationStatusColors[row.status]" size="small">
                  {{ reconciliationStatusLabels[row.status] }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column label="处理人" width="100">
              <template #default="{ row }">{{ row.reconciledBy || '-' }}</template>
            </el-table-column>
            <el-table-column label="处理时间" width="160">
              <template #default="{ row }">{{ row.reconciledAt || '-' }}</template>
            </el-table-column>
            <el-table-column label="操作" width="100" fixed="right">
              <template #default="{ row }">
                <el-button
                  v-if="row.status === 'unmatched'"
                  type="primary"
                  link
                  size="small"
                  @click="openReconcileDialog(row)"
                >
                  处理
                </el-button>
              </template>
            </el-table-column>
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="平台流水" name="platform">
          <div class="tabs-header">
            <div class="tabs-title">平台收款记录</div>
            <el-button type="primary" size="small" @click="openAddPlatformDialog">
              <el-icon><Plus /></el-icon>
              新增
            </el-button>
          </div>
          <el-table :data="platformTxs" v-loading="store.loading">
            <el-table-column prop="transactionNo" label="交易单号" width="200" />
            <el-table-column label="金额" width="120">
              <template #default="{ row }">¥{{ row.amount.toFixed(2) }}</template>
            </el-table-column>
            <el-table-column prop="paymentMethod" label="支付方式" width="120">
              <template #default="{ row }">
                {{ { wechat: '微信', alipay: '支付宝', card: '银行卡' }[row.paymentMethod] || row.paymentMethod }}
              </template>
            </el-table-column>
            <el-table-column prop="platform" label="来源平台" width="120" />
            <el-table-column prop="paidAt" label="支付时间" width="180" />
            <el-table-column label="状态" width="100">
              <template #default="{ row }">
                <el-tag :type="row.status === 'success' ? 'success' : row.status === 'refunded' ? 'warning' : 'danger'" size="small">
                  {{ { success: '成功', refunded: '已退款', failed: '失败' }[row.status] }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="remark" label="备注" />
          </el-table>
        </el-tab-pane>

        <el-tab-pane label="门店记账" name="store">
          <div class="tabs-header">
            <div class="tabs-title">门店收支记录</div>
            <el-button type="primary" size="small" @click="openAddStoreDialog">
              <el-icon><Plus /></el-icon>
              新增
            </el-button>
          </div>
          <el-table :data="storeTxs" v-loading="store.loading">
            <el-table-column prop="transactionNo" label="记账单号" width="200" />
            <el-table-column label="金额" width="120">
              <template #default="{ row }">
                <span :class="row.accountType === 'income' ? 'income' : 'expense'">
                  {{ row.accountType === 'income' ? '+' : '-' }}¥{{ row.amount.toFixed(2) }}
                </span>
              </template>
            </el-table-column>
            <el-table-column prop="category" label="分类" width="120" />
            <el-table-column prop="recordedBy" label="记账人" width="100" />
            <el-table-column prop="recordedAt" label="记账时间" width="180" />
            <el-table-column label="类型" width="80">
              <template #default="{ row }">
                <el-tag :type="row.accountType === 'income' ? 'success' : 'danger'" size="small">
                  {{ row.accountType === 'income' ? '收入' : '支出' }}
                </el-tag>
              </template>
            </el-table-column>
            <el-table-column prop="remark" label="备注" />
          </el-table>
        </el-tab-pane>
      </el-tabs>
    </el-card>

    <el-dialog v-model="reconcileDialogVisible" title="差异处理" width="500px">
      <div v-if="currentRecord" class="reconcile-form">
        <el-descriptions :column="1" border size="small" style="margin-bottom: 16px">
          <el-descriptions-item label="平台金额">¥{{ currentRecord.platformAmount.toFixed(2) }}</el-descriptions-item>
          <el-descriptions-item label="门店金额">¥{{ currentRecord.storeAmount.toFixed(2) }}</el-descriptions-item>
          <el-descriptions-item label="差异金额">¥{{ currentRecord.diffAmount.toFixed(2) }}</el-descriptions-item>
          <el-descriptions-item label="差异类型">
            <el-tag type="danger" size="small">{{ diffTypeLabels[currentRecord.diffType!] }}</el-tag>
          </el-descriptions-item>
        </el-descriptions>
        <el-form label-width="100px">
          <el-form-item label="处理人">
            <el-input v-model="reconcileForm.reconciledBy" placeholder="请输入处理人姓名" />
          </el-form-item>
          <el-form-item label="处理说明">
            <el-input v-model="reconcileForm.remark" type="textarea" :rows="3" placeholder="请说明差异原因" />
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="reconcileDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmReconcile">确认处理</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="batchDialogVisible" title="批量处理差异" width="500px">
      <div class="batch-info">
        <el-alert type="info" :closable="false" style="margin-bottom: 16px">
          <template #title>
            已选择 {{ selectedRecords.length }} 条待核对记录，将统一标记为已处理
          </template>
        </el-alert>
        <el-form label-width="100px">
          <el-form-item label="处理人" required>
            <el-input v-model="batchForm.reconciledBy" placeholder="请输入处理人姓名" />
          </el-form-item>
          <el-form-item label="处理说明">
            <el-input v-model="batchForm.remark" type="textarea" :rows="3" placeholder="请说明差异原因（可选）" />
          </el-form-item>
        </el-form>
      </div>
      <template #footer>
        <el-button @click="batchDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="confirmBatch">确认批量处理</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="addPlatformDialogVisible" title="新增平台流水" width="500px">
      <el-form :model="platformForm" :rules="platformRules" ref="platformFormRef" label-width="100px">
        <el-form-item label="交易单号" prop="transactionNo">
          <el-input v-model="platformForm.transactionNo" placeholder="请输入交易单号" />
        </el-form-item>
        <el-form-item label="金额" prop="amount">
          <el-input-number v-model="platformForm.amount" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        <el-form-item label="支付方式" prop="paymentMethod">
          <el-select v-model="platformForm.paymentMethod" style="width: 100%">
            <el-option label="微信" value="wechat" />
            <el-option label="支付宝" value="alipay" />
            <el-option label="银行卡" value="card" />
            <el-option label="现金" value="cash" />
          </el-select>
        </el-form-item>
        <el-form-item label="来源平台" prop="platform">
          <el-select v-model="platformForm.platform" style="width: 100%">
            <el-option label="企业微信" value="企业微信" />
            <el-option label="支付宝" value="支付宝" />
            <el-option label="美团" value="美团" />
            <el-option label="抖音" value="抖音" />
            <el-option label="其他" value="其他" />
          </el-select>
        </el-form-item>
        <el-form-item label="支付时间" prop="paidAt">
          <el-date-picker v-model="platformForm.paidAt" type="datetime" style="width: 100%" value-format="YYYY-MM-DD HH:mm:ss" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="platformForm.remark" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="addPlatformDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitPlatformTx">确定</el-button>
      </template>
    </el-dialog>

    <el-dialog v-model="addStoreDialogVisible" title="新增门店记账" width="500px">
      <el-form :model="storeForm" :rules="storeRules" ref="storeFormRef" label-width="100px">
        <el-form-item label="记账单号" prop="transactionNo">
          <el-input v-model="storeForm.transactionNo" placeholder="请输入记账单号" />
        </el-form-item>
        <el-form-item label="金额" prop="amount">
          <el-input-number v-model="storeForm.amount" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        <el-form-item label="收支类型" prop="accountType">
          <el-select v-model="storeForm.accountType" style="width: 100%">
            <el-option label="收入" value="income" />
            <el-option label="支出" value="expense" />
          </el-select>
        </el-form-item>
        <el-form-item label="分类" prop="category">
          <el-select v-model="storeForm.category" style="width: 100%">
            <el-option label="维修费" value="维修费" />
            <el-option label="保养费" value="保养费" />
            <el-option label="配件费" value="配件费" />
            <el-option label="洗车费" value="洗车费" />
            <el-option label="耗材采购" value="耗材采购" />
            <el-option label="其他" value="其他" />
          </el-select>
        </el-form-item>
        <el-form-item label="记账人" prop="recordedBy">
          <el-input v-model="storeForm.recordedBy" placeholder="请输入记账人" />
        </el-form-item>
        <el-form-item label="记账时间" prop="recordedAt">
          <el-date-picker v-model="storeForm.recordedAt" type="datetime" style="width: 100%" value-format="YYYY-MM-DD HH:mm:ss" />
        </el-form-item>
        <el-form-item label="备注">
          <el-input v-model="storeForm.remark" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="addStoreDialogVisible = false">取消</el-button>
        <el-button type="primary" @click="submitStoreTx">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, computed, onMounted } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import dayjs from 'dayjs'
import { useAppStore } from '../stores'
import { reconciliationApi, platformTxApi, storeAccountApi } from '../api'
import { reconciliationStatusLabels, reconciliationStatusColors, diffTypeLabels, type ReconciliationRecord, type PlatformTransaction, type StoreAccount } from '../types'
import { Refresh, Plus } from '@element-plus/icons-vue'

const store = useAppStore()

const currentDate = ref(dayjs().format('YYYY-MM-DD'))
const activeTab = ref('records')
const filterStatus = ref('')
const stats = ref({ total: 0, matched: 0, unmatched: 0, reconciled: 0, totalDiff: 0 })

const tableRef = ref()
const reconcileDialogVisible = ref(false)
const batchDialogVisible = ref(false)
const addPlatformDialogVisible = ref(false)
const addStoreDialogVisible = ref(false)
const currentRecord = ref<ReconciliationRecord | null>(null)
const platformTxs = ref<PlatformTransaction[]>([])
const storeTxs = ref<StoreAccount[]>([])
const selectedRecords = ref<ReconciliationRecord[]>([])

const platformFormRef = ref<FormInstance>()
const storeFormRef = ref<FormInstance>()

const reconcileForm = reactive({
  reconciledBy: '',
  remark: ''
})

const batchForm = reactive({
  reconciledBy: '',
  remark: ''
})

const platformForm = reactive({
  transactionNo: '',
  amount: 0,
  paymentMethod: 'wechat',
  platform: '企业微信',
  paidAt: '',
  remark: ''
})

const storeForm = reactive({
  transactionNo: '',
  amount: 0,
  accountType: 'income' as const,
  category: '维修费',
  recordedBy: '',
  recordedAt: '',
  remark: ''
})

const platformRules: FormRules = {
  transactionNo: [{ required: true, message: '请输入交易单号', trigger: 'blur' }],
  amount: [{ required: true, message: '请输入金额', trigger: 'blur' }],
  paymentMethod: [{ required: true, message: '请选择支付方式', trigger: 'change' }],
  platform: [{ required: true, message: '请选择来源平台', trigger: 'change' }],
  paidAt: [{ required: true, message: '请选择支付时间', trigger: 'change' }]
}

const storeRules: FormRules = {
  transactionNo: [{ required: true, message: '请输入记账单号', trigger: 'blur' }],
  amount: [{ required: true, message: '请输入金额', trigger: 'blur' }],
  accountType: [{ required: true, message: '请选择收支类型', trigger: 'change' }],
  category: [{ required: true, message: '请选择分类', trigger: 'change' }],
  recordedBy: [{ required: true, message: '请输入记账人', trigger: 'blur' }],
  recordedAt: [{ required: true, message: '请选择记账时间', trigger: 'change' }]
}

const filteredRecords = computed(() => {
  if (!filterStatus.value) return store.reconciliationRecords
  return store.reconciliationRecords.filter(r => r.status === filterStatus.value)
})

function isSelectable(row: ReconciliationRecord) {
  return row.status === 'unmatched'
}

function handleSelectionChange(selection: ReconciliationRecord[]) {
  selectedRecords.value = selection
}

function clearSelection() {
  if (tableRef.value) {
    tableRef.value.clearSelection()
  }
  selectedRecords.value = []
}

async function performReconciliation() {
  try {
    await reconciliationApi.perform(currentDate.value)
    ElMessage.success('对账完成')
    clearSelection()
    await loadReconciliation()
    await loadStats()
  } catch (e: any) {
    ElMessage.error(e.message || '对账失败')
  }
}

function openReconcileDialog(record: ReconciliationRecord) {
  currentRecord.value = record
  reconcileForm.reconciledBy = ''
  reconcileForm.remark = ''
  reconcileDialogVisible.value = true
}

async function confirmReconcile() {
  if (!currentRecord.value || !reconcileForm.reconciledBy) {
    ElMessage.warning('请输入处理人')
    return
  }
  try {
    await reconciliationApi.reconcile(currentRecord.value.id, reconcileForm.reconciledBy, reconcileForm.remark)
    ElMessage.success('处理成功')
    reconcileDialogVisible.value = false
    clearSelection()
    await loadReconciliation()
    await loadStats()
  } catch (e: any) {
    ElMessage.error(e.message || '处理失败')
  }
}

function openBatchDialog() {
  if (selectedRecords.value.length === 0) {
    ElMessage.warning('请先选择要处理的记录')
    return
  }
  batchForm.reconciledBy = ''
  batchForm.remark = ''
  batchDialogVisible.value = true
}

async function confirmBatch() {
  if (!batchForm.reconciledBy) {
    ElMessage.warning('请输入处理人')
    return
  }
  try {
    const ids = selectedRecords.value.map(r => r.id)
    const result = await reconciliationApi.batchReconcile(ids, batchForm.reconciledBy, batchForm.remark) as any
    ElMessage.success(`成功处理 ${result.count} 条记录`)
    batchDialogVisible.value = false
    clearSelection()
    await loadReconciliation()
    await loadStats()
  } catch (e: any) {
    ElMessage.error(e.message || '批量处理失败')
  }
}

function openAddPlatformDialog() {
  Object.assign(platformForm, {
    transactionNo: `PT${dayjs().format('YYYYMMDDHHmmss')}`,
    amount: 0,
    paymentMethod: 'wechat',
    platform: '企业微信',
    paidAt: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    remark: ''
  })
  addPlatformDialogVisible.value = true
}

async function submitPlatformTx() {
  if (!platformFormRef.value) return
  await platformFormRef.value.validate(async (valid) => {
    if (valid) {
      try {
        await platformTxApi.create(platformForm)
        ElMessage.success('创建成功')
        addPlatformDialogVisible.value = false
        await loadPlatformTxs()
      } catch (e: any) {
        ElMessage.error(e.message || '创建失败')
      }
    }
  })
}

function openAddStoreDialog() {
  Object.assign(storeForm, {
    transactionNo: `ST${dayjs().format('YYYYMMDDHHmmss')}`,
    amount: 0,
    accountType: 'income',
    category: '维修费',
    recordedBy: '',
    recordedAt: dayjs().format('YYYY-MM-DD HH:mm:ss'),
    remark: ''
  })
  addStoreDialogVisible.value = true
}

async function submitStoreTx() {
  if (!storeFormRef.value) return
  await storeFormRef.value.validate(async (valid) => {
    if (valid) {
      try {
        await storeAccountApi.create(storeForm)
        ElMessage.success('创建成功')
        addStoreDialogVisible.value = false
        await loadStoreTxs()
      } catch (e: any) {
        ElMessage.error(e.message || '创建失败')
      }
    }
  })
}

async function loadReconciliation() {
  await store.loadReconciliation({ date: currentDate.value })
}

async function loadStats() {
  const data = await reconciliationApi.stats(currentDate.value)
  stats.value = data as any
}

async function loadPlatformTxs() {
  const startDate = dayjs(currentDate.value).startOf('month').format('YYYY-MM-DD HH:mm:ss')
  const endDate = dayjs(currentDate.value).endOf('month').format('YYYY-MM-DD HH:mm:ss')
  const data = await platformTxApi.list({ startDate, endDate })
  platformTxs.value = data as PlatformTransaction[]
}

async function loadStoreTxs() {
  const startDate = dayjs(currentDate.value).startOf('month').format('YYYY-MM-DD HH:mm:ss')
  const endDate = dayjs(currentDate.value).endOf('month').format('YYYY-MM-DD HH:mm:ss')
  const data = await storeAccountApi.list({ startDate, endDate })
  storeTxs.value = data as StoreAccount[]
}

onMounted(async () => {
  await loadReconciliation()
  await loadStats()
  await loadPlatformTxs()
  await loadStoreTxs()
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
  color: #fff;
}

.stat-card.total { background: linear-gradient(135deg, #667eea, #764ba2); }
.stat-card.matched { background: linear-gradient(135deg, #11998e, #38ef7d); }
.stat-card.unmatched { background: linear-gradient(135deg, #f093fb, #f5576c); }
.stat-card.reconciled { background: linear-gradient(135deg, #4facfe, #00f2fe); }

.stat-label {
  font-size: 13px;
  opacity: 0.9;
  margin-bottom: 8px;
}

.stat-value {
  font-size: 28px;
  font-weight: 700;
}

.filter-bar {
  margin-bottom: 16px;
  display: flex;
  align-items: center;
}

.tabs-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.tabs-title {
  font-weight: 600;
  color: #303133;
}

.tx-no {
  color: #409eff;
  font-weight: 500;
}

.missing {
  color: #f56c6c;
  font-weight: 500;
}

.diff-amount {
  color: #f56c6c;
  font-weight: 600;
}

.income {
  color: #67c23a;
  font-weight: 600;
}

.expense {
  color: #f56c6c;
  font-weight: 600;
}

.reconcile-form, .batch-info {
  padding: 16px 0;
}
</style>
