import { getSupabaseClient } from './supabase'
import { generateIdempotencyKey } from './inventory'

export interface CyclePondMetricRow {
  cycle_pond_id: string
  cycle_id: string
  cycle_code: string
  cycle_status: string
  fish_species: string
  pond_id: string
  pond_code: string
  pond_name: string
  start_at: string
  target_abw_g: number | null
  target_sr: number | null
  target_fcr: number | null
  stocked_count: number
  inbound_count: number
  outbound_count: number
  mortality_count: number
  harvest_count: number
  adjustment_count: number
  current_population: number
  start_biomass_kg: number
  latest_abw_g: number | null
  latest_sample_at: string | null
  total_feed_kg: number
}

export interface FishEventRow {
  id: string
  cycle_pond_id: string
  kind: string
  signed_count: number
  biomass_kg: number | null
  event_at: string
}

export interface CycleRefOption {
  id: string
  label: string
}

export async function listCyclePondMetrics(farmId: string): Promise<CyclePondMetricRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_cycle_pond_metrics', { p_farm: farmId })
  if (error) throw error
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    cycle_pond_id: String(r.cycle_pond_id),
    cycle_id: String(r.cycle_id),
    cycle_code: String(r.cycle_code),
    cycle_status: String(r.cycle_status),
    fish_species: String(r.fish_species),
    pond_id: String(r.pond_id),
    pond_code: String(r.pond_code),
    pond_name: String(r.pond_name),
    start_at: String(r.start_at),
    target_abw_g: r.target_abw_g !== null ? Number(r.target_abw_g) : null,
    target_sr: r.target_sr !== null ? Number(r.target_sr) : null,
    target_fcr: r.target_fcr !== null ? Number(r.target_fcr) : null,
    stocked_count: Number(r.stocked_count ?? 0),
    inbound_count: Number(r.inbound_count ?? 0),
    outbound_count: Number(r.outbound_count ?? 0),
    mortality_count: Number(r.mortality_count ?? 0),
    harvest_count: Number(r.harvest_count ?? 0),
    adjustment_count: Number(r.adjustment_count ?? 0),
    current_population: Number(r.current_population ?? 0),
    start_biomass_kg: Number(r.start_biomass_kg ?? 0),
    latest_abw_g: r.latest_abw_g !== null ? Number(r.latest_abw_g) : null,
    latest_sample_at: r.latest_sample_at ? String(r.latest_sample_at) : null,
    total_feed_kg: Number(r.total_feed_kg ?? 0),
  }))
}

export async function listRecentFishEvents(farmId: string): Promise<FishEventRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('fish_events')
    .select('id, cycle_pond_id, kind, signed_count, biomass_kg, event_at')
    .eq('farm_id', farmId)
    .order('event_at', { ascending: false })
    .limit(20)
  if (error) throw error
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    id: String(r.id),
    cycle_pond_id: String(r.cycle_pond_id),
    kind: String(r.kind),
    signed_count: Number(r.signed_count),
    biomass_kg: r.biomass_kg !== null ? Number(r.biomass_kg) : null,
    event_at: String(r.event_at),
  }))
}

export async function loadCycleRefs(farmId: string, isOwner: boolean): Promise<{
  fishTypes: CycleRefOption[]
  ponds: CycleRefOption[]
  suppliers: CycleRefOption[]
}> {
  const supabase = getSupabaseClient()
  const [ftRes, pondRes] = await Promise.all([
    supabase
      .from('master_fish_types')
      .select('id, code, species, size_label')
      .eq('farm_id', farmId)
      .eq('active', true)
      .order('code'),
    supabase
      .from('ponds')
      .select('id, code, name, status')
      .eq('farm_id', farmId)
      .neq('status', 'archived')
      .order('code'),
  ])

  let suppliers: CycleRefOption[] = []
  if (isOwner) {
    const supRes = await supabase
      .from('master_suppliers')
      .select('id, code, name')
      .eq('farm_id', farmId)
      .eq('active', true)
      .order('code')
    suppliers = ((supRes.data ?? []) as Array<{ id: string; code: string; name: string }>).map(
      (s) => ({ id: s.id, label: `${s.code} — ${s.name}` }),
    )
  }

  return {
    fishTypes: ((ftRes.data ?? []) as Array<{ id: string; code: string; species: string; size_label: string | null }>).map(
      (f) => ({ id: f.id, label: f.size_label ? `${f.species} (${f.size_label})` : `${f.code} — ${f.species}` }),
    ),
    ponds: ((pondRes.data ?? []) as Array<{ id: string; code: string; name: string; status: string }>).map(
      (p) => ({ id: p.id, label: `${p.code} — ${p.name}` }),
    ),
    suppliers,
  }
}

export async function quickCreateFishType(params: {
  farmId: string
  species: string
  sizeLabel?: string
  defaultWeightG?: number | null
}): Promise<CycleRefOption> {
  const supabase = getSupabaseClient()
  const species = params.species.trim()
  const code = `${species}${params.sizeLabel ? `-${params.sizeLabel}` : ''}`
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 18) || `FISH-${Math.floor(100 + Math.random() * 900)}`

  const { data, error } = await supabase.rpc('upsert_master_fish_type', {
    p_farm: params.farmId,
    p_id: null,
    p_code: code,
    p_species: species,
    p_size_label: params.sizeLabel?.trim() || null,
    p_default_weight_g: params.defaultWeightG ?? null,
    p_active: true,
  })
  if (error) throw error
  const id = (data as { id: string }).id
  return { id, label: params.sizeLabel ? `${species} (${params.sizeLabel})` : `${code} — ${species}` }
}

export async function createCycleWithPond(params: {
  farmId: string
  code: string
  fishTypeId: string
  pondId: string
  startAt: string
  targetAbwG: number
  targetSr: number
  targetFcr: number
}) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('create_cycle_with_pond', {
    p_farm: params.farmId,
    p_code: params.code.trim().toUpperCase(),
    p_fish_type_id: params.fishTypeId,
    p_pond_id: params.pondId,
    p_start_at: params.startAt,
    p_target_abw_g: params.targetAbwG,
    p_target_sr: params.targetSr,
    p_target_fcr: params.targetFcr,
  })
  if (error) throw error
  return data as { cycle_id: string; cycle_pond_id: string }
}

export async function postStocking(params: {
  farmId: string
  cyclePondId: string
  count: number
  totalBiomassKg: number
  cost: number
  paymentMode: 'cash' | 'credit'
  supplierId?: string | null
  eventAt: string
  dueDate?: string | null
}) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('post_stocking', {
    p_farm: params.farmId,
    p_cycle_pond: params.cyclePondId,
    p_count: Math.round(params.count),
    p_total_biomass_kg: params.totalBiomassKg,
    p_cost: params.cost,
    p_payment_mode: params.paymentMode,
    p_supplier_id: params.supplierId || null,
    p_event_at: params.eventAt,
    p_key: generateIdempotencyKey('stk'),
    p_due_date: params.paymentMode === 'credit' && params.dueDate ? params.dueDate : null,
  })
  if (error) throw error
  return data
}

export async function postSampling(params: {
  farmId: string
  cyclePondId: string
  sampleCount: number
  totalG: number
  eventAt: string
  notes?: string
}) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('post_sampling', {
    p_farm: params.farmId,
    p_cycle_pond: params.cyclePondId,
    p_sample_count: Math.round(params.sampleCount),
    p_total_g: params.totalG,
    p_event_at: params.eventAt,
    p_method: 'timbang',
    p_notes: params.notes || null,
  })
  if (error) throw error
  return data as { id: string; abw_g: number }
}

export async function postMortality(params: {
  farmId: string
  cyclePondId: string
  count: number
  eventAt: string
  causeNote?: string
}) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('post_mortality', {
    p_farm: params.farmId,
    p_cycle_pond: params.cyclePondId,
    p_count: Math.round(params.count),
    p_event_at: params.eventAt,
    p_cause_note: params.causeNote || null,
  })
  if (error) throw error
  return data as { id: string; remaining_population: number }
}

export async function postFishTransfer(params: {
  farmId: string
  sourceCyclePondId: string
  destCyclePondId: string
  count: number
  biomassKg: number
  eventAt: string
}) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('post_fish_transfer', {
    p_farm: params.farmId,
    p_source_cycle_pond: params.sourceCyclePondId,
    p_dest_cycle_pond: params.destCyclePondId,
    p_count: Math.round(params.count),
    p_biomass_kg: params.biomassKg,
    p_event_at: params.eventAt,
  })
  if (error) throw error
  return data as { id: string; source_remaining: number }
}
