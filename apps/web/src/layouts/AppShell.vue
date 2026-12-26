<script setup lang="ts">
import { computed } from 'vue'
import { useRoute, useRouter, RouterLink, RouterView } from 'vue-router'
import {
  LayoutDashboard,
  Activity,
  Waves,
  RefreshCw,
  Package,
  Wallet,
  Database,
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
import type { Component } from 'vue'

interface NavItem {
  label: string
  to: string
  icon: Component
  ownerOnly?: boolean
  devOnly?: boolean
  phaseTag?: string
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
      items: [{ label: 'Stok & Pakan', to: '/inventory', icon: Package }],
    },
    {
      label: 'Keuangan',
      items: [{ label: 'Ringkasan Keuangan', to: '/finance', icon: Wallet, ownerOnly: true, phaseTag: 'F5' }],
    },
    {
      label: 'Administrasi',
      items: [
        { label: 'Master Data', to: '/master/ikan', icon: Database },
        { label: 'Perangkat IoT', to: '/devices', icon: Cpu, ownerOnly: true },
        { label: 'Simulasi Telemetri', to: '/simulator', icon: FlaskConical, devOnly: true },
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
  { label: 'Beranda', to: '/dashboard', icon: LayoutDashboard },
  { label: 'Kolam', to: '/ponds', icon: Waves },
  { label: 'Monitor', to: '/monitoring', icon: Activity },
  { label: 'Master', to: '/master/ikan', icon: Database },
])

const roleLabel = computed(() => (farm.isOwner ? 'Pemilik' : 'Operator'))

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
      <div class="flex h-14 items-center gap-2.5 border-b border-border px-4">
        <div
          class="flex h-7 w-7 items-center justify-center rounded-sm bg-navy text-xs font-bold text-white"
          aria-hidden="true"
        >
          CT
        </div>
        <div class="min-w-0 leading-tight">
          <div class="truncate text-sm font-semibold text-navy">Cakra Smart Farm</div>
          <div class="truncate text-[10px] text-muted">Cakra Tirta Abadi</div>
        </div>
      </div>

      <nav class="flex-1 overflow-y-auto px-2.5 py-3 space-y-4" aria-label="Navigasi utama">
        <div v-for="group in navGroups" :key="group.label">
          <div class="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-subtle">
            {{ group.label }}
          </div>
          <ul class="space-y-0.5">
            <li v-for="item in group.items" :key="item.to">
              <RouterLink
                :to="item.to"
                class="flex items-center justify-between gap-2 rounded-sm px-2.5 py-1.5 text-[13px] font-medium transition-colors"
                :class="
                  isActive(item.to)
                    ? 'bg-accent-soft text-navy'
                    : 'text-muted hover:bg-surface-subtle hover:text-ink'
                "
              >
                <span class="flex items-center gap-2 min-w-0">
                  <component
                    :is="item.icon"
                    :size="16"
                    :stroke-width="1.75"
                    :class="isActive(item.to) ? 'text-accent' : 'text-subtle'"
                    aria-hidden="true"
                  />
                  <span class="truncate">{{ item.label }}</span>
                </span>
                <span
                  v-if="item.phaseTag"
                  class="rounded-sm border border-border px-1 py-px text-[10px] font-medium text-subtle"
                  :title="`Terjadwal pada ${item.phaseTag}`"
                >
                  {{ item.phaseTag }}
                </span>
              </RouterLink>
            </li>
          </ul>
        </div>
      </nav>

      <div class="border-t border-border p-3">
        <div class="flex items-center justify-between gap-2">
          <div class="min-w-0">
            <p class="truncate text-xs font-semibold text-ink">{{ auth.displayName }}</p>
            <p class="truncate text-[11px] text-muted">{{ roleLabel }}</p>
          </div>
          <button
            type="button"
            class="rounded-sm border border-border p-1.5 text-muted hover:bg-surface-subtle hover:text-ink cursor-pointer"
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
      <div class="fixed inset-0 bg-slate-900/35" @click="ui.sidebarOpenMobile = false" />
      <aside class="relative z-10 flex w-64 max-w-[82vw] flex-col bg-surface border-r border-border">
        <div class="flex h-14 items-center justify-between border-b border-border px-4">
          <span class="text-sm font-semibold text-navy">Cakra Smart Farm</span>
          <button
            type="button"
            class="rounded-sm p-1 text-muted hover:bg-surface-subtle cursor-pointer"
            aria-label="Tutup menu"
            @click="ui.sidebarOpenMobile = false"
          >
            <X :size="18" />
          </button>
        </div>
        <nav class="flex-1 overflow-y-auto px-2.5 py-3 space-y-4">
          <div v-for="group in navGroups" :key="group.label">
            <div class="mb-1 px-2 text-[10px] font-semibold uppercase tracking-wider text-subtle">
              {{ group.label }}
            </div>
            <ul class="space-y-0.5">
              <li v-for="item in group.items" :key="item.to">
                <RouterLink
                  :to="item.to"
                  class="flex items-center justify-between gap-2 rounded-sm px-2.5 py-2 text-[13px] font-medium"
                  :class="
                    isActive(item.to)
                      ? 'bg-accent-soft text-navy'
                      : 'text-muted hover:bg-surface-subtle hover:text-ink'
                  "
                  @click="ui.sidebarOpenMobile = false"
                >
                  <span class="flex items-center gap-2">
                    <component :is="item.icon" :size="16" :stroke-width="1.75" />
                    <span>{{ item.label }}</span>
                  </span>
                  <span
                    v-if="item.phaseTag"
                    class="rounded-sm border border-border px-1 py-px text-[10px] text-subtle"
                  >
                    {{ item.phaseTag }}
                  </span>
                </RouterLink>
              </li>
            </ul>
          </div>
        </nav>
        <div class="border-t border-border p-3">
          <button
            type="button"
            class="flex w-full items-center justify-center gap-2 rounded-sm border border-border py-2 text-xs font-medium text-ink hover:bg-surface-subtle cursor-pointer"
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
        <div class="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            class="rounded-sm border border-border p-1.5 text-ink hover:bg-surface-subtle lg:hidden cursor-pointer"
            aria-label="Buka menu navigasi"
            @click="ui.sidebarOpenMobile = true"
          >
            <Menu :size="17" :stroke-width="1.75" />
          </button>

          <div class="relative min-w-0">
            <select
              v-if="farm.memberships.length > 1"
              :value="farm.currentFarmId ?? ''"
              aria-label="Pilih farm aktif"
              class="h-8 appearance-none rounded-sm border border-border bg-canvas pl-2.5 pr-7 text-xs font-semibold text-navy cursor-pointer"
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
            <span v-else class="truncate text-sm font-semibold text-navy">
              {{ farm.activeMembership?.farmName ?? 'Cakra Smart Farm' }}
            </span>
          </div>

          <span
            class="hidden sm:inline-flex items-center rounded-sm border border-border bg-canvas px-1.5 py-0.5 text-[11px] font-medium text-muted"
          >
            {{ roleLabel }}
          </span>
        </div>

        <div class="flex items-center gap-2 shrink-0">
          <span
            v-if="!isOnline"
            class="inline-flex items-center gap-1 rounded-sm border border-warn-border bg-warn-soft px-2 py-0.5 text-[11px] font-medium text-warn"
          >
            <WifiOff :size="12" />
            <span>Offline</span>
          </span>
          <span
            v-if="isSimulatorEnabled"
            class="hidden sm:inline-flex items-center rounded-sm border border-warn-border bg-warn-soft px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-warn"
          >
            DEV
          </span>
          <span class="hidden md:inline text-[11px] text-muted tabular-nums">
            {{ farm.timezone }}
          </span>
        </div>
      </header>

      <main class="flex-1 px-4 py-5 pb-20 lg:px-6 lg:pb-6">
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
        :class="isActive(item.to) ? 'text-accent' : 'text-muted'"
      >
        <component :is="item.icon" :size="18" :stroke-width="1.75" />
        <span>{{ item.label }}</span>
      </RouterLink>
      <button
        type="button"
        class="flex flex-col items-center justify-center gap-0.5 py-2 text-[10px] font-medium text-muted cursor-pointer"
        @click="ui.sidebarOpenMobile = true"
      >
        <Menu :size="18" :stroke-width="1.75" />
        <span>Menu</span>
      </button>
    </nav>
  </div>
</template>
