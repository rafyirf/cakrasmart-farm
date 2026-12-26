import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getSupabaseClient } from '@/services/supabase'
import { normalizeError } from '@/services/errors'
import type { FarmRole } from '@/types/database'
import type { ActiveMembership, AppError } from '@/types/domain'

const ACTIVE_FARM_KEY = 'cakra_active_farm_id'

interface MembershipJoinRow {
  id: string
  farm_id: string
  role: FarmRole
  active: boolean
  farms: {
    id: string
    name: string
    timezone: string
    currency: string
  } | null
}

export const useFarmStore = defineStore('farm', () => {
  const memberships = ref<ActiveMembership[]>([])
  const activeFarmId = ref<string | null>(
    typeof localStorage !== 'undefined' ? localStorage.getItem(ACTIVE_FARM_KEY) : null,
  )
  const loading = ref(false)
  const loaded = ref(false)
  const error = ref<AppError | null>(null)

  const activeMembership = computed<ActiveMembership | null>(() => {
    if (memberships.value.length === 0) return null
    const matched = memberships.value.find((m) => m.farmId === activeFarmId.value)
    return matched ?? memberships.value[0] ?? null
  })

  const currentFarmId = computed(() => activeMembership.value?.farmId ?? null)
  const currentRole = computed<FarmRole | null>(() => activeMembership.value?.role ?? null)
  const isOwner = computed(() => currentRole.value === 'owner')
  const isOperator = computed(() => currentRole.value === 'operator')
  const hasMembership = computed(() => memberships.value.length > 0)
  const timezone = computed(() => activeMembership.value?.timezone ?? 'Asia/Jakarta')

  async function loadMemberships(userId: string) {
    loading.value = true
    error.value = null
    try {
      const supabase = getSupabaseClient()
      const { data, error: err } = await supabase
        .from('farm_members')
        .select('id, farm_id, role, active, farms ( id, name, timezone, currency )')
        .eq('user_id', userId)
        .eq('active', true)

      if (err) {
        error.value = normalizeError(err)
        memberships.value = []
        return
      }

      const rows = (data ?? []) as unknown as MembershipJoinRow[]
      memberships.value = rows
        .filter((row): row is MembershipJoinRow & { farms: NonNullable<MembershipJoinRow['farms']> } =>
          Boolean(row.farms),
        )
        .map((row) => ({
          id: row.id,
          farmId: row.farm_id,
          farmName: row.farms.name,
          timezone: row.farms.timezone,
          currency: row.farms.currency,
          role: row.role,
          active: row.active,
        }))

      if (memberships.value.length > 0) {
        const currentValid = memberships.value.some((m) => m.farmId === activeFarmId.value)
        if (!currentValid) {
          selectFarm(memberships.value[0]!.farmId)
        }
      }
    } catch (err) {
      error.value = normalizeError(err)
      memberships.value = []
    } finally {
      loading.value = false
      loaded.value = true
    }
  }

  function selectFarm(farmId: string) {
    if (!memberships.value.some((m) => m.farmId === farmId)) return
    activeFarmId.value = farmId
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(ACTIVE_FARM_KEY, farmId)
    }
  }

  function reset() {
    memberships.value = []
    activeFarmId.value = null
    loaded.value = false
    error.value = null
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(ACTIVE_FARM_KEY)
    }
  }

  return {
    memberships,
    activeFarmId,
    activeMembership,
    currentFarmId,
    currentRole,
    isOwner,
    isOperator,
    hasMembership,
    timezone,
    loading,
    loaded,
    error,
    loadMemberships,
    selectFarm,
    reset,
  }
})
