<script setup lang="ts">
import { computed, type Component } from 'vue'
import { useRoute, useRouter, RouterLink, RouterView } from 'vue-router'
import {
  LayoutDashboard,
  Activity,
  Waves,
  RefreshCw,
  Package,
  Wallet,
  CalendarClock,
  Calculator,
  Database,
  Users,
  Cpu,
  FlaskConical,
  LogOut,
  Menu,
  X,
  WifiOff,
  ChevronDown,
} from '@lucide/vue'
import { useAuthStore } from '@/stores/auth'
import { useFarmStore } from '@/stores/farm'
import { useUiStore } from '@/stores/ui'
import { useOnlineStatus } from '@/composables/useOnlineStatus'
import { isSimulatorEnabled } from '@/services/supabase'
import BrandLogo from '@/components/ui/BrandLogo.vue'

interface NavItem {
  label: string
  to: string
  icon: Component
  ownerOnly?: boolean
  devOnly?: boolean
}

interface NavGroup {
  label: string
  items: NavItem[]
}

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const farm = useFarmStore()
const ui = useUiStore()
const { isOnline } = useOnlineStatus()

const navGroups = computed<NavGroup[]>(() => {
  const raw: NavGroup[] = [
    {
      label: 'Ringkasan',
      items: [
        { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
        { label: 'Live Monitoring', to: '/monitoring', icon: Activity },
      ],
    },
    {
      label: 'Budidaya',
      items: [
        { label: 'Kolam', to: '/ponds', icon: Waves },
        { label: 'Siklus', to: '/cycles', icon: RefreshCw },
      ],
    },
    {
      label: 'Persediaan',
      items: [
        { label: 'Stok & Pakan', to: '/inventory', icon: Package },
        { label: 'Kalkulator Pakan', to: '/calculator', icon: Calculator },
      ],
    },
    {
      label: 'Keuangan',
      items: [
        { label: 'Ringkasan Keuangan', to: '/finance', icon: Wallet, ownerOnly: true },
        { label: 'Utang & Tempo', to: '/payables', icon: CalendarClock, ownerOnly: true },
      ],
    },
    {
      label: 'Administrasi',
      items: [
        { label: 'Master Data', to: '/master/ikan', icon: Database },
        { label: 'Kelola Pengguna', to: '/users', icon: Users, ownerOnly: true },
        { label: 'Perangkat IoT', to: '/devices', icon: Cpu, ownerOnly: true },
        { label: 'Simulasi Sensor', to: '/simulator', icon: FlaskConical, devOnly: true },
      ],
    },
  ]

  return raw
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => {
        if (item.ownerOnly && !farm.isOwner) return false
        if (item.devOnly && !isSimulatorEnabled) return false
        return true
      }),
    }))
    .filter((group) => group.items.length > 0)
})

const mobilePrimaryNav = computed<NavItem[]>(() => [
  { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Monitoring', to: '/monitoring', icon: Activity },
  { label: 'Siklus', to: '/cycles', icon: RefreshCw },
  { label: 'Stok', to: '/inventory', icon: Package },
])

const roleLabel = computed(() => (farm.isOwner ? 'CEO / Owner' : 'Admin / Operator'))

function isActive(to: string): boolean {
  if (to === '/master/ikan') return route.path.startsWith('/master')
  return route.path === to || route.path.startsWith(`${to}/`)
}

function handleFarmChange(event: Event) {
  const select = event.target as HTMLSelectElement
  farm.selectFarm(select.value)
}

async function handleSignOut() {
  await auth.signOut()
  router.push('/login')
}
</script>

<template>
  <div class="flex min-h-screen bg-canvas text-ink">
    <!-- Desktop Sidebar (240px) -->
    <aside
      class="hidden lg:flex lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-border lg:bg-surface"
    >
      <div class="flex h-14 items-center border-b border-border px-4">
        <RouterLink to="/dashboard" class="min-w-0">
          <BrandLogo :size="28" />
        </RouterLink>
      </div>

      <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-5" aria-label="Navigasi utama">
        <div v-for="group in navGroups" :key="group.label">
          <div class="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-subtle">
            {{ group.label }}
          </div>
          <ul class="space-y-0.5">
            <li v-for="item in group.items" :key="item.to">
              <RouterLink
                :to="item.to"
                class="flex items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-[13px] font-medium transition-colors"
                :class="
                  isActive(item.to)
                    ? 'bg-accent-soft text-brand'
                    : 'text-muted hover:bg-canvas hover:text-ink'
                "
              >
                <component
                  :is="item.icon"
                  :size="16"
                  :stroke-width="1.75"
                  :class="isActive(item.to) ? 'text-accent' : 'text-subtle'"
                  aria-hidden="true"
                />
                <span class="truncate">{{ item.label }}</span>
              </RouterLink>
            </li>
          </ul>
        </div>
      </nav>

      <div class="border-t border-border p-3">
        <div class="flex items-center justify-between gap-2 rounded-[6px] px-1 py-0.5">
          <div class="min-w-0">
            <p class="truncate text-xs font-semibold text-ink">{{ auth.displayName }}</p>
            <p class="truncate text-[11px] text-subtle">{{ roleLabel }}</p>
          </div>
          <button
            type="button"
            class="rounded-[6px] border border-border p-1.5 text-muted hover:bg-canvas hover:text-ink cursor-pointer"
            title="Keluar"
            aria-label="Keluar dari akun"
            @click="handleSignOut"
          >
            <LogOut :size="14" :stroke-width="1.75" />
          </button>
        </div>
      </div>
    </aside>

    <!-- Mobile Drawer Sidebar -->
    <div v-if="ui.sidebarOpenMobile" class="fixed inset-0 z-40 flex lg:hidden">
      <div class="fixed inset-0 bg-[#101828]/40" @click="ui.sidebarOpenMobile = false" />
      <aside class="relative z-10 flex w-64 max-w-[82vw] flex-col bg-surface border-r border-border shadow-sm">
        <div class="flex h-14 items-center justify-between border-b border-border px-4">
          <BrandLogo :size="26" />
          <button
            type="button"
            class="rounded-[6px] p-1 text-muted hover:bg-canvas cursor-pointer"
            aria-label="Tutup menu"
            @click="ui.sidebarOpenMobile = false"
          >
            <X :size="18" />
          </button>
        </div>
        <nav class="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          <div v-for="group in navGroups" :key="group.label">
            <div class="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-wider text-subtle">
              {{ group.label }}
            </div>
            <ul class="space-y-0.5">
              <li v-for="item in group.items" :key="item.to">
                <RouterLink
                  :to="item.to"
                  class="flex items-center gap-2.5 rounded-[6px] px-2.5 py-2 text-[13px] font-medium"
                  :class="
                    isActive(item.to)
                      ? 'bg-accent-soft text-brand'
                      : 'text-muted hover:bg-canvas hover:text-ink'
                  "
                  @click="ui.sidebarOpenMobile = false"
                >
                  <component
                    :is="item.icon"
                    :size="16"
                    :stroke-width="1.75"
                    :class="isActive(item.to) ? 'text-accent' : 'text-subtle'"
                  />
                  <span>{{ item.label }}</span>
                </RouterLink>
              </li>
            </ul>
          </div>
        </nav>
        <div class="border-t border-border p-3">
          <button
            type="button"
            class="flex w-full items-center justify-center gap-2 rounded-[6px] border border-border py-2 text-xs font-medium text-ink hover:bg-canvas cursor-pointer"
            @click="handleSignOut"
          >
            <LogOut :size="14" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>
    </div>

    <!-- Main Area -->
    <div class="flex min-w-0 flex-1 flex-col">
      <header
        class="sticky top-0 z-30 flex h-14 items-center justify-between gap-3 border-b border-border bg-surface px-4 lg:px-6"
      >
        <div class="flex items-center gap-3 min-w-0">
          <button
            type="button"
            class="rounded-[6px] border border-border p-1.5 text-ink hover:bg-canvas lg:hidden cursor-pointer"
            aria-label="Buka menu navigasi"
            @click="ui.sidebarOpenMobile = true"
          >
            <Menu :size="17" :stroke-width="1.75" />
          </button>

          <div class="lg:hidden">
            <BrandLogo :size="24" :show-wordmark="false" />
          </div>

          <div class="relative min-w-0">
            <select
              v-if="farm.memberships.length > 1"
              :value="farm.currentFarmId ?? ''"
              aria-label="Pilih farm aktif"
              class="h-8 appearance-none rounded-[6px] border border-border bg-canvas pl-3 pr-7 text-xs font-semibold text-ink cursor-pointer"
              @change="handleFarmChange"
            >
              <option v-for="m in farm.memberships" :key="m.farmId" :value="m.farmId">
                {{ m.farmName }}
              </option>
            </select>
            <ChevronDown
              v-if="farm.memberships.length > 1"
              :size="13"
              class="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-muted"
            />
            <span v-else class="truncate text-sm font-semibold text-ink">
              {{ farm.activeMembership?.farmName ?? 'Cakra Smart Farm' }}
            </span>
          </div>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <span
            v-if="!isOnline"
            class="inline-flex items-center gap-1 rounded-[6px] border border-warn-border bg-warn-soft px-2 py-0.5 text-[11px] font-medium text-warn"
          >
            <WifiOff :size="12" />
            <span>Offline</span>
          </span>
          <span class="hidden sm:inline text-[11px] font-medium text-subtle">
            {{ roleLabel }} · {{ farm.timezone }}
          </span>
        </div>
      </header>

      <main class="flex-1 px-4 py-6 pb-20 lg:px-6 lg:pb-6">
        <div class="mx-auto max-w-[1440px]">
          <RouterView />
        </div>
      </main>
    </div>

    <!-- Mobile Bottom Navigation -->
    <nav
      class="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-border bg-surface lg:hidden"
      aria-label="Navigasi seluler"
    >
      <RouterLink
        v-for="item in mobilePrimaryNav"
        :key="item.to"
        :to="item.to"
        class="flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium"
        :class="isActive(item.to) ? 'text-brand' : 'text-subtle'"
      >
        <component
          :is="item.icon"
          :size="18"
          :stroke-width="1.75"
          :class="isActive(item.to) ? 'text-accent' : 'text-subtle'"
        />
        <span>{{ item.label }}</span>
      </RouterLink>
      <button
        type="button"
        class="flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium text-subtle cursor-pointer"
        @click="ui.sidebarOpenMobile = true"
      >
        <Menu :size="18" :stroke-width="1.75" />
        <span>Lainnya</span>
      </button>
    </nav>
  </div>
</template>
