import { createRouter, createWebHashHistory } from 'vue-router'
import type { RouteRecordRaw } from 'vue-router'

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/schedule'
  },
  {
    path: '/schedule',
    name: 'Schedule',
    component: () => import('../views/ScheduleView.vue'),
    meta: { title: '工位排期', icon: 'Calendar' }
  },
  {
    path: '/booking',
    name: 'Booking',
    component: () => import('../views/BookingView.vue'),
    meta: { title: '预约管理', icon: 'List' }
  },
  {
    path: '/stations',
    name: 'Stations',
    component: () => import('../views/StationsView.vue'),
    meta: { title: '工位管理', icon: 'Tools' }
  },
  {
    path: '/vehicles',
    name: 'Vehicles',
    component: () => import('../views/VehiclesView.vue'),
    meta: { title: '车辆管理', icon: 'Van' }
  },
  {
    path: '/reconciliation',
    name: 'Reconciliation',
    component: () => import('../views/ReconciliationView.vue'),
    meta: { title: '双向对账', icon: 'PieChart' }
  },
  {
    path: '/settlement',
    name: 'Settlement',
    component: () => import('../views/SettlementView.vue'),
    meta: { title: '工时结算', icon: 'Money' }
  }
]

const router = createRouter({
  history: createWebHashHistory(),
  routes
})

router.beforeEach((to, _from, next) => {
  document.title = `${to.meta.title || '汽修厂管理系统'} - 企业微信应用`
  next()
})

export default router
