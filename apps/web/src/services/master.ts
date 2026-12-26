import { getSupabaseClient } from './supabase'
import type { FeedCatalogItem } from '@/types/database'
import type { MasterTypeSlug } from '@/types/domain'

const MASTER_TABLE_MAP: Record<
  MasterTypeSlug,
  { table: string; filter?: Record<string, string>; orderBy: string }
> = {
  ikan: { table: 'master_fish_types', orderBy: 'code' },
  satuan: { table: 'master_units', orderBy: 'code' },
  pakan: { table: 'master_items', filter: { kind: 'feed' }, orderBy: 'sku' },
  item: { table: 'master_items', orderBy: 'sku' },
  lokasi: { table: 'inventory_locations', orderBy: 'code' },
  supplier: { table: 'master_suppliers', orderBy: 'code' },
  pelanggan: { table: 'master_customers', orderBy: 'code' },
  akun: { table: 'chart_of_accounts', orderBy: 'code' },
  kategori: { table: 'master_categories', orderBy: 'code' },
  standar: { table: 'master_cultivation_standards', orderBy: 'effective_from' },
}

export const MASTER_RPC_BY_SLUG: Record<MasterTypeSlug, string> = {
  ikan: 'upsert_master_fish_type',
  satuan: 'upsert_master_unit',
  pakan: 'upsert_master_item',
  item: 'upsert_master_item',
  lokasi: 'upsert_inventory_location',
  supplier: 'upsert_master_supplier',
  pelanggan: 'upsert_master_customer',
  akun: 'upsert_chart_of_account',
  kategori: 'upsert_master_category',
  standar: 'upsert_master_cultivation_standard',
}

export async function listMasterSection(
  farmId: string,
  slug: MasterTypeSlug,
  isOwner: boolean,
): Promise<Array<Record<string, unknown>>> {
  const supabase = getSupabaseClient()

  // Operators must read non-financial feed catalog via sanitized SECURITY DEFINER RPC
  if (slug === 'pakan' && !isOwner) {
    const { data, error } = await supabase.rpc('list_feed_catalog', { p_farm: farmId })
    if (error) throw error
    return ((data ?? []) as FeedCatalogItem[]).map((item) => ({ ...item }))
  }

  const target = MASTER_TABLE_MAP[slug]
  let query = supabase.from(target.table).select('*').eq('farm_id', farmId)
  if (target.filter) {
    for (const [k, v] of Object.entries(target.filter)) {
      query = query.eq(k, v)
    }
  }
  const { data, error } = await query.order(target.orderBy, { ascending: true })
  if (error) throw error
  return (data ?? []) as Array<Record<string, unknown>>
}

export interface SelectOption {
  id: string
  label: string
}

export async function listReferenceOptions(
  farmId: string,
  slug: MasterTypeSlug,
): Promise<{
  units: SelectOption[]
  fishTypes: SelectOption[]
  accounts: SelectOption[]
}> {
  const supabase = getSupabaseClient()
  const units: SelectOption[] = []
  const fishTypes: SelectOption[] = []
  const accounts: SelectOption[] = []

  if (slug === 'pakan' || slug === 'item') {
    const { data, error } = await supabase
      .from('master_units')
      .select('id, code, dimension')
      .eq('farm_id', farmId)
      .eq('active', true)
      .order('code')
    if (!error && data) {
      for (const r of data as Array<{ id: string; code: string; dimension: string }>) {
        units.push({ id: r.id, label: `${r.code} (${r.dimension})` })
      }
    }
  }

  if (slug === 'standar') {
    const { data, error } = await supabase
      .from('master_fish_types')
      .select('id, code, species')
      .eq('farm_id', farmId)
      .eq('active', true)
      .order('code')
    if (!error && data) {
      for (const r of data as Array<{ id: string; code: string; species: string }>) {
        fishTypes.push({ id: r.id, label: `${r.code} — ${r.species}` })
      }
    }
  }

  if (slug === 'kategori') {
    const { data, error } = await supabase
      .from('chart_of_accounts')
      .select('id, code, name, kind')
      .eq('farm_id', farmId)
      .eq('active', true)
      .order('code')
    if (!error && data) {
      for (const r of data as Array<{ id: string; code: string; name: string; kind: string }>) {
        accounts.push({ id: r.id, label: `${r.code} — ${r.name} (${r.kind})` })
      }
    }
  }

  return { units, fishTypes, accounts }
}

export async function upsertMasterRecord(
  farmId: string,
  slug: MasterTypeSlug,
  payload: Record<string, unknown>,
  existingId: string | null,
): Promise<{ id: string; action: string }> {
  const supabase = getSupabaseClient()
  const rpcName = MASTER_RPC_BY_SLUG[slug]

  const toNum = (v: unknown): number | null => {
    if (v === '' || v === null || v === undefined) return null
    const n = Number(v)
    return Number.isFinite(n) ? n : null
  }
  const toBool = (v: unknown): boolean => v !== false && v !== 'false'

  let args: Record<string, unknown>
  switch (slug) {
    case 'ikan':
      args = {
        p_farm: farmId,
        p_id: existingId,
        p_code: String(payload.code ?? ''),
        p_species: String(payload.species ?? ''),
        p_size_label: payload.size_label ? String(payload.size_label) : null,
        p_default_weight_g: toNum(payload.default_weight_g),
        p_active: toBool(payload.active),
      }
      break
    case 'satuan':
      args = {
        p_farm: farmId,
        p_id: existingId,
        p_code: String(payload.code ?? ''),
        p_dimension: String(payload.dimension ?? ''),
        p_base_factor: toNum(payload.base_factor) ?? 1,
        p_active: toBool(payload.active),
      }
      break
    case 'lokasi':
      args = {
        p_farm: farmId,
        p_id: existingId,
        p_code: String(payload.code ?? ''),
        p_name: String(payload.name ?? ''),
        p_active: toBool(payload.active),
      }
      break
    case 'pakan':
    case 'item':
      args = {
        p_farm: farmId,
        p_id: existingId,
        p_sku: String(payload.sku ?? ''),
        p_kind: slug === 'pakan' ? 'feed' : String(payload.kind ?? 'feed'),
        p_name: String(payload.name ?? ''),
        p_base_unit_id: String(payload.base_unit_id ?? ''),
        p_pack_factor: toNum(payload.pack_factor) ?? 1,
        p_protein_pct: toNum(payload.protein_pct),
        p_reference_price: toNum(payload.reference_price),
        p_active: toBool(payload.active),
      }
      break
    case 'supplier':
    case 'pelanggan':
      args = {
        p_farm: farmId,
        p_id: existingId,
        p_code: String(payload.code ?? ''),
        p_name: String(payload.name ?? ''),
        p_contact: payload.contact ? String(payload.contact) : null,
        p_address: payload.address ? String(payload.address) : null,
        p_active: toBool(payload.active),
      }
      break
    case 'akun':
      args = {
        p_farm: farmId,
        p_id: existingId,
        p_code: String(payload.code ?? ''),
        p_name: String(payload.name ?? ''),
        p_kind: String(payload.kind ?? 'expense'),
        p_active: toBool(payload.active),
      }
      break
    case 'kategori':
      args = {
        p_farm: farmId,
        p_id: existingId,
        p_code: String(payload.code ?? ''),
        p_name: String(payload.name ?? ''),
        p_kind: String(payload.kind ?? 'expense'),
        p_default_account_id: String(payload.default_account_id ?? ''),
        p_active: toBool(payload.active),
      }
      break
    case 'standar':
      args = {
        p_farm: farmId,
        p_id: existingId,
        p_fish_type_id: String(payload.fish_type_id ?? ''),
        p_version: toNum(payload.version) ?? 1,
        p_phase: String(payload.phase ?? ''),
        p_effective_from: String(payload.effective_from ?? ''),
        p_size_min_g: toNum(payload.size_min_g),
        p_size_max_g: toNum(payload.size_max_g),
        p_feeding_rate: toNum(payload.feeding_rate),
        p_target_fcr: toNum(payload.target_fcr),
        p_target_sr: toNum(payload.target_sr),
      }
      break
  }

  const { data, error } = await supabase.rpc(rpcName, args)
  if (error) throw error
  return data as { id: string; action: string }
}
