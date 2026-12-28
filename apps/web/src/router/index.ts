import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useFarmStore } from '@/stores/farm'
import { isSimulatorEnabled } from '@/services/supabase'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    public?: boolean
    requiresAuth?: boolean
    allowNoMembership?: boolean
    ownerOnly?: boolean
    devOnly?: boolean
  }
}

export function sanitizeRedirectPath(raw: unknown): string {
  if (typeof raw !== 'string') return '/dashboard'
  if (!raw.startsWith('/') || raw.startsWith('//') || raw.startsWith('/login')) {
    return '/dashboard'
  }
  return raw
}

const routes: RouteRecordRaw[] = [
  {
    path: '/login',
    name: 'login',
    component: () => import('@/views/LoginView.vue'),
    meta: { public: true, title: 'Masuk' },
  },
  {
    path: '/onboarding',
    name: 'onboarding',
    component: () => import('@/views/NoMembershipView.vue'),
    meta: { requiresAuth: true, allowNoMembership: true, title: 'Akses Farm' },
  },
  {
    path: '/',
    component: () => import('@/layouts/AppShell.vue'),
    meta: { requiresAuth: true },
    children: [
      { path: '', redirect: '/dashboard' },
      {
        path: 'dashboard',
        name: 'dashboard',
        component: () => import('@/views/DashboardView.vue'),
        meta: { title: 'Dashboard', requiresAuth: true },
      },
      {
        path: 'ponds',
        name: 'ponds',
        component: () => import('@/views/PondsView.vue'),
        meta: { title: 'Kolam', requiresAuth: true },
      },
      {
        path: 'ponds/:id',
        name: 'pond-detail',
        component: () => import('@/views/PondDetailView.vue'),
        meta: { title: 'Detail Kolam', requiresAuth: true },
      },
      {
        path: 'master',
        redirect: '/master/ikan',
      },
      {
        path: 'master/:type',
        name: 'master',
        component: () => import('@/views/MasterDataView.vue'),
        meta: { title: 'Master Data', requiresAuth: true },
      },
      {
        path: 'devices',
        name: 'devices',
        component: () => import('@/views/DevicesView.vue'),
        meta: { title: 'Perangkat IoT', requiresAuth: true, ownerOnly: true },
      },
      {
        path: 'users',
        name: 'users',
        component: () => import('@/views/UsersView.vue'),
        meta: { title: 'Kelola Pengguna', requiresAuth: true, ownerOnly: true },
      },
      {
        path: 'simulator',
        name: 'simulator',
        component: () => import('@/views/TelemetrySimulatorView.vue'),
        meta: { title: 'Simulasi Telemetri (DEV)', requiresAuth: true, devOnly: true },
      },
      {
        path: 'monitoring',
        name: 'monitoring',
        component: () => import('@/views/MonitoringView.vue'),
        meta: { title: 'Live Monitoring', requiresAuth: true },
      },
      {
        path: 'cycles',
        name: 'cycles',
        component: () => import('@/views/CyclesView.vue'),
        meta: { title: 'Siklus Budidaya', requiresAuth: true },
      },
      {
        path: 'inventory',
        name: 'inventory',
        component: () => import('@/views/InventoryView.vue'),
        meta: { title: 'Persediaan & Pakan', requiresAuth: true },
      },
      {
        path: 'calculator',
        name: 'calculator',
        component: () => import('@/views/FeedCalculatorView.vue'),
        meta: { title: 'Kalkulator Pakan', requiresAuth: true },
      },
      {
        path: 'payables',
        name: 'payables',
        component: () => import('@/views/PayablesView.vue'),
        meta: { title: 'Utang & Tempo', requiresAuth: true, ownerOnly: true },
      },
      {
        path: 'finance',
        name: 'finance',
        component: () => import('@/views/FinanceView.vue'),
        meta: { title: 'Ringkasan Keuangan', requiresAuth: true, ownerOnly: true },
      },
      {
        path: 'forbidden',
        name: 'forbidden',
        component: () => import('@/views/ForbiddenView.vue'),
        meta: { title: 'Akses Dibatasi', requiresAuth: true },
      },
    ],
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/dashboard',
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  const farm = useFarmStore()

  if (!auth.initialized) {
    await auth.initialize()
  }

  if (to.meta.devOnly && !isSimulatorEnabled) {
    return { name: 'dashboard' }
  }

  if (to.meta.public) {
    if (auth.isAuthenticated) {
      return farm.hasMembership ? { name: 'dashboard' } : { name: 'onboarding' }
    }
    return true
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login', query: { next: sanitizeRedirectPath(to.fullPath) } }
  }

  if (to.meta.allowNoMembership) {
    if (farm.hasMembership) return { name: 'dashboard' }
    return true
  }

  if (!farm.hasMembership) {
    return { name: 'onboarding' }
  }

  // UX guard only — RLS and SECURITY DEFINER RPCs remain authoritative server-side
  if (to.meta.ownerOnly && !farm.isOwner) {
    return { name: 'forbidden' }
  }

  return true
})

router.afterEach((to) => {
  const pageTitle = typeof to.meta.title === 'string' ? to.meta.title : ''
  document.title = pageTitle ? `${pageTitle} — Cakra Smart Farm` : 'Cakra Smart Farm'
})

export default router
