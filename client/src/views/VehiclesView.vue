<template>
  <div class="vehicles-view">
    <el-card shadow="never">
      <template #header>
        <div class="card-header">
          <span class="title">车辆信息管理</span>
          <div class="header-actions">
            <el-input
              v-model="searchKeyword"
              placeholder="搜索车牌号/车主/电话"
              style="width: 240px; margin-right: 12px"
              clearable
              @clear="handleSearch"
              @keyup.enter="handleSearch"
            >
              <template #prefix>
                <el-icon><Search /></el-icon>
              </template>
            </el-input>
            <el-button type="primary" @click="openCreateDialog">
              <el-icon><Plus /></el-icon>
              新增车辆
            </el-button>
          </div>
        </div>
      </template>

      <el-table :data="store.vehicles" v-loading="store.loading">
        <el-table-column prop="plateNumber" label="车牌号" width="120">
          <template #default="{ row }">
            <span class="plate-number">{{ row.plateNumber }}</span>
          </template>
        </el-table-column>
        <el-table-column label="车辆信息">
          <template #default="{ row }">
            <span>{{ row.brand }} {{ row.model }} {{ row.color || '' }}</span>
          </template>
        </el-table-column>
        <el-table-column prop="ownerName" label="车主姓名" width="100" />
        <el-table-column prop="ownerPhone" label="联系电话" width="130" />
        <el-table-column prop="createdAt" label="登记时间" />
        <el-table-column label="操作" width="150" fixed="right">
          <template #default="{ row }">
            <el-button type="primary" link @click="openEditDialog(row)">编辑</el-button>
            <el-button type="danger" link @click="handleDelete(row)">删除</el-button>
          </template>
        </el-table-column>
      </el-table>

      <el-empty v-if="store.vehicles.length === 0 && !store.loading" description="暂无车辆数据" />
    </el-card>

    <el-dialog v-model="dialogVisible" :title="isEdit ? '编辑车辆' : '新增车辆'" width="500px">
      <el-form :model="form" :rules="rules" ref="formRef" label-width="100px">
        <el-form-item label="车牌号" prop="plateNumber">
          <el-input v-model="form.plateNumber" placeholder="请输入车牌号" />
        </el-form-item>
        <el-form-item label="品牌" prop="brand">
          <el-input v-model="form.brand" placeholder="请输入品牌" />
        </el-form-item>
        <el-form-item label="型号" prop="model">
          <el-input v-model="form.model" placeholder="请输入型号" />
        </el-form-item>
        <el-form-item label="颜色">
          <el-input v-model="form.color" placeholder="请输入颜色" />
        </el-form-item>
        <el-form-item label="车主姓名" prop="ownerName">
          <el-input v-model="form.ownerName" placeholder="请输入车主姓名" />
        </el-form-item>
        <el-form-item label="联系电话" prop="ownerPhone">
          <el-input v-model="form.ownerPhone" placeholder="请输入联系电话" />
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
import { vehicleApi } from '../api'
import type { Vehicle } from '../types'
import { Plus, Search } from '@element-plus/icons-vue'

const store = useAppStore()

const dialogVisible = ref(false)
const isEdit = ref(false)
const editId = ref('')
const searchKeyword = ref('')
const formRef = ref<FormInstance>()

const form = reactive({
  plateNumber: '',
  brand: '',
  model: '',
  color: '',
  ownerName: '',
  ownerPhone: ''
})

const rules: FormRules = {
  plateNumber: [{ required: true, message: '请输入车牌号', trigger: 'blur' }],
  brand: [{ required: true, message: '请输入品牌', trigger: 'blur' }],
  model: [{ required: true, message: '请输入型号', trigger: 'blur' }],
  ownerName: [{ required: true, message: '请输入车主姓名', trigger: 'blur' }],
  ownerPhone: [
    { required: true, message: '请输入联系电话', trigger: 'blur' },
    { pattern: /^1[3-9]\d{9}$/, message: '请输入正确的手机号', trigger: 'blur' }
  ]
}

function openCreateDialog() {
  isEdit.value = false
  editId.value = ''
  Object.assign(form, {
    plateNumber: '',
    brand: '',
    model: '',
    color: '',
    ownerName: '',
    ownerPhone: ''
  })
  dialogVisible.value = true
}

function openEditDialog(vehicle: Vehicle) {
  isEdit.value = true
  editId.value = vehicle.id
  Object.assign(form, {
    plateNumber: vehicle.plateNumber,
    brand: vehicle.brand,
    model: vehicle.model,
    color: vehicle.color || '',
    ownerName: vehicle.ownerName,
    ownerPhone: vehicle.ownerPhone
  })
  dialogVisible.value = true
}

async function handleSubmit() {
  if (!formRef.value) return
  await formRef.value.validate(async (valid) => {
    if (valid) {
      try {
        if (isEdit.value) {
          await vehicleApi.update(editId.value, form)
          ElMessage.success('更新成功')
        } else {
          await vehicleApi.create(form)
          ElMessage.success('创建成功')
        }
        dialogVisible.value = false
        await store.loadVehicles()
      } catch (e: any) {
        ElMessage.error(e.message || '操作失败')
      }
    }
  })
}

async function handleDelete(vehicle: Vehicle) {
  try {
    await ElMessageBox.confirm(`确定要删除车辆"${vehicle.plateNumber}"吗？`, '确认删除', {
      type: 'warning'
    })
    await vehicleApi.delete(vehicle.id)
    ElMessage.success('删除成功')
    await store.loadVehicles(searchKeyword.value)
  } catch (e: any) {
    if (e !== 'cancel') {
      ElMessage.error(e.message || '删除失败')
    }
  }
}

async function handleSearch() {
  await store.loadVehicles(searchKeyword.value)
}

onMounted(() => {
  store.loadVehicles()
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

.plate-number {
  display: inline-block;
  background: linear-gradient(135deg, #1e3a8a, #1e40af);
  color: #fff;
  padding: 4px 10px;
  border-radius: 4px;
  font-weight: 600;
  font-size: 13px;
  font-family: 'Arial', sans-serif;
  letter-spacing: 1px;
}
</style>
