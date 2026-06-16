<template>
  <div class="stations-view">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span class="title">工位资源管理</span>
          <el-button type="primary" @click="openCreateDialog">
            <el-icon><Plus /></el-icon>
            新增工位
          </el-button>
        </div>
      </template>

      <el-row :gutter="20">
        <el-col :span="4" v-for="station in store.stations" :key="station.id">
          <div class="station-card" :class="station.status">
            <div class="station-icon">
              <el-icon :size="32"><component :is="getStationIcon(station.type)" /></el-icon>
            </div>
            <div class="station-name">{{ station.name }}</div>
            <div class="station-type">{{ stationTypeLabels[station.type] }}</div>
            <div class="station-rate">¥{{ station.hourlyRate }}/小时</div>
            <el-tag :type="getStatusTagType(station.status)" size="small">
              {{ stationStatusLabels[station.status] }}
            </el-tag>
            <div class="station-actions">
              <el-button type="primary" link @click="openEditDialog(station)">编辑</el-button>
              <el-button type="danger" link @click="handleDelete(station)">删除</el-button>
            </div>
          </div>
        </el-col>
      </el-row>

      <el-table v-if="store.stations.length > 0" :data="store.stations" style="margin-top: 24px">
        <el-table-column prop="name" label="工位名称" />
        <el-table-column prop="type" label="工位类型">
          <template #default="{ row }">
            {{ stationTypeLabels[row.type] }}
          </template>
        </el-table-column>
        <el-table-column prop="hourlyRate" label="小时费率">
          <template #default="{ row }">
            ¥{{ row.hourlyRate.toFixed(2) }}
          </template>
        </el-table-column>
        <el-table-column prop="status" label="状态">
          <template #default="{ row }">
            <el-tag :type="getStatusTagType(row.status)">
              {{ stationStatusLabels[row.status] }}
            </el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="description" label="描述" />
        <el-table-column prop="createdAt" label="创建时间" />
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="openEditDialog(row)">编辑</el-button>
            <el-button type="danger" link @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>
    </el-card>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑工位' : '新增工位'" width="500px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
        <el-form-item label="工位名称" prop="name">
          <el-input v-model="form.name" placeholder="请输入工位名称" />
        </el-form-item>
        <el-form-item label="工位类型" prop="type">
          <el-select v-model="form.type" placeholder="请选择工位类型" style="width: 100%">
            <el-option label="举升机" value="lift" />
            <el-option label="平板工位" value="flat" />
            <el-option label="检测工位" value="inspection" />
            <el-option label="洗车位" value="wash" />
          </el-select>
        </el-form-item>
        <el-form-item label="小时费率" prop="hourlyRate">
          <el-input-number v-model="form.hourlyRate" :min="0" :precision="2" style="width: 100%" />
        </el-form-item>
        <el-form-item label="状态" prop="status">
          <el-select v-model="form.status" style="width: 100%">
            <el-option label="正常" value="active" />
            <el-option label="停用" value="inactive" />
            <el-option label="维护中" value="maintenance" />
          </el-select>
        </el-form-item>
        <el-form-item label="描述">
          <el-input v-model="form.description" type="textarea" :rows="3" placeholder="请输入描述" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" @click="handleSubmit">确定</el-button>
      </template>
    </el-dialog>
  </div>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage, ElMessageBox, type FormInstance, type FormRules } from 'element-plus'
import { useAppStore } from '../stores'
import { stationApi } from '../api'
import { stationTypeLabels, stationStatusLabels, type Station } from '../types'
import { Plus, Tools, Monitor, Position, Dish } from '@element-plus/icons-vue'

const store = useAppStore()

const dialogVisible = ref(false)
const isEdit = ref(false)
const editId = ref('')
const formRef = ref<FormInstance>()

const form = reactive({
  name: '',
  type: 'lift' as const,
  status: 'active' as const,
  hourlyRate: 100,
  description: ''
})

const rules: FormRules = {
  name: [{ required: true, message: '请输入工位名称', trigger: 'blur' }],
  type: [{ required: true, message: '请选择工位类型', trigger: 'change' }],
  hourlyRate: [{ required: true, message: '请输入小时费率', trigger: 'blur' }],
  status: [{ required: true, message: '请选择状态', trigger: 'change' }]
}

function getStationIcon(type: string) {
  const icons: Record<string, any> = {
    lift: Tools,
    flat: Monitor,
    inspection: Position,
    wash: Dish
  }
  return icons[type] || Tools
}

function getStatusTagType(status: string) {
  const types: Record<string, string> = {
    active: 'success',
    inactive: 'info',
    maintenance: 'warning'
  }
  return types[status] || 'info'
}

function openCreateDialog() {
  isEdit.value = false
  editId.value = ''
  Object.assign(form, {
    name: '',
    type: 'lift',
    status: 'active',
    hourlyRate: 100,
    description: ''
  })
  dialogVisible.value = true
}

function openEditDialog(station: Station) {
  isEdit.value = true
  editId.value = station.id
  Object.assign(form, {
    name: station.name,
    type: station.type,
    status: station.status,
    hourlyRate: station.hourlyRate,
    description: station.description || ''
  })
  dialogVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (valid) {
      try {
        if (isEdit.value) {
          await stationApi.update(editId.value, form)
          ElMessage.success('更新成功')
        } else {
          await stationApi.create(form)
          ElMessage.success('创建成功')
        }
        dialogVisible.value = false
        await store.loadStations()
      } catch (e: any) {
        ElMessage.error(e.message || '操作失败')
      }
    }
  })
}

async function handleDelete(station: Station) {
  try {
    await ElMessageBox.confirm(`确定要删除工位"${station.name}"吗？`, '确认删除', {
      type: 'warning'
    })
    await stationApi.delete(station.id)
    ElMessage.success('删除成功')
    await store.loadStations()
  } catch (e: any) {
    if (e !== 'cancel') {
      ElMessage.error(e.message || '删除失败')
    }
  }
}

onMounted(() => {
  store.loadStations()
})
</script>

<style scoped>
.stations-view {
  padding: 0;
}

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

.station-card {
  background: #fff;
  border: 1px solid #e4e7ed;
  border-radius: 8px;
  padding: 20px;
  text-align: center;
  margin-bottom: 20px;
  transition: all 0.3s;
}

.station-card:hover {
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.1);
  transform: translateY(-2px);
}

.station-card.maintenance {
  opacity: 0.6;
}

.station-card.inactive {
  opacity: 0.5;
}

.station-icon {
  color: #409eff;
  margin-bottom: 12px;
}

.station-name {
  font-size: 16px;
  font-weight: 600;
  color: #303133;
  margin-bottom: 8px;
}

.station-type {
  color: #909399;
  font-size: 13px;
  margin-bottom: 8px;
}

.station-rate {
  color: #f56c6c;
  font-weight: 600;
  margin-bottom: 12px;
}

.station-actions {
  margin-top: 12px;
  display: flex;
  justify-content: center;
  gap: 16px;
}
</style>
