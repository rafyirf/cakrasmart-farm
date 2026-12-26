import { getSupabaseClient } from './supabase'

export interface InventoryBalanceView {
  item_id: string
  sku: string
  kind: string
  name: string
  unit_code: string
  pack_factor: number
  location_id: string
  location_code: string
  location_name: string
  qty: number
  value: number | null
  unit_cost: number | null
}

export interface InventoryMovementView {
  id: string
  item_sku: string
  item_name: string
  location_code: string
  qty_signed: number
  unit_cost: number
  value_signed: number
  source_type: string
  event_at: string
  journal_id: string
}

export interface InventoryRefOption {
  id: string
  label: string
  kind?: string
  packFactor?: number
}

export async function listInventoryBalances(
  farmId: string,
  isOwner: boolean,
): Promise<InventoryBalanceView[]> {
  const supabase = getSupabaseClient()

  if (!isOwner) {
    const { data, error } = await supabase.rpc('list_inventory_qty_safe', { p_farm: farmId })
    if (error) throw error
    return ((data ?? []) as Array<Record<string, unknown>>).map((row) => ({
      item_id: String(row.item_id),
      sku: String(row.sku),
      kind: String(row.kind),
      name: String(row.name),
      unit_code: String(row.unit_code),
      location_id: String(row.location_id),
      location_code: String(row.location_code),
      location_name: String(row.location_name),
      pack_factor: Number(row.pack_factor ?? 1),
      qty: Number(row.qty),
      value: null,
      unit_cost: null,
    }))
  }

  const { data, error } = await supabase
    .from('inventory_balances')
    .select(
      'item_id, location_id, qty, value, master_items ( sku, kind, name, pack_factor, master_units ( code ) ), inventory_locations ( code, name )',
    )
    .eq('farm_id', farmId)

  if (error) throw error

  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => {
    const item = row.master_items as { sku: string; kind: string; name: string; pack_factor?: number | null; master_units?: { code: string } | null } | null
    const loc = row.inventory_locations as { code: string; name: string } | null
    const qty = Number(row.qty ?? 0)
    const value = Number(row.value ?? 0)
    const packFactor = Number(item?.pack_factor ?? 1)
    return {
      item_id: String(row.item_id),
      sku: item?.sku ?? '—',
      kind: item?.kind ?? '—',
      name: item?.name ?? '—',
      unit_code: item?.master_units?.code ?? '',
      pack_factor: Number.isFinite(packFactor) && packFactor > 0 ? packFactor : 1,
      location_id: String(row.location_id),
      location_code: loc?.code ?? '—',
      location_name: loc?.name ?? '—',
      qty,
      value,
      unit_cost: qty > 0 ? value / qty : null,
    }
  })
}

export async function listInventoryMovements(farmId: string): Promise<InventoryMovementView[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('inventory_movements')
    .select(
      'id, qty_signed, unit_cost, value_signed, source_type, event_at, journal_id, master_items ( sku, name ), inventory_locations ( code )',
    )
    .eq('farm_id', farmId)
    .order('event_at', { ascending: false })
    .limit(100)

  if (error) throw error

  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => {
    const item = row.master_items as { sku: string; name: string } | null
    const loc = row.inventory_locations as { code: string } | null
    return {
      id: String(row.id),
      item_sku: item?.sku ?? '—',
      item_name: item?.name ?? '—',
      location_code: loc?.code ?? '—',
      qty_signed: Number(row.qty_signed),
      unit_cost: Number(row.unit_cost),
      value_signed: Number(row.value_signed),
      source_type: String(row.source_type),
      event_at: String(row.event_at),
      journal_id: String(row.journal_id),
    }
  })
}

export async function loadInventoryRefs(farmId: string, isOwner: boolean): Promise<{
  items: InventoryRefOption[]
  locations: InventoryRefOption[]
  suppliers: InventoryRefOption[]
  activeCyclePonds: InventoryRefOption[]
  hasCoaAndPeriod: boolean
}> {
  const supabase = getSupabaseClient()
  const [locRes, cpRes] = await Promise.all([
    supabase
      .from('inventory_locations')
      .select('id, code, name')
      .eq('farm_id', farmId)
      .eq('active', true)
      .order('code'),
    supabase
      .from('cycle_ponds')
      .select('id, ponds ( code, name ), cultivation_cycles ( code, status )')
      .eq('farm_id', farmId)
      .eq('status', 'active'),
  ])

  const locations = ((locRes.data ?? []) as Array<{ id: string; code: string; name: string }>).map(
    (l) => ({ id: l.id, label: `${l.code} — ${l.name}` }),
  )

  const activeCyclePonds = ((cpRes.data ?? []) as Array<Record<string, unknown>>)
    .filter((row) => {
      const cycle = row.cultivation_cycles as { status?: string } | null
      return cycle?.status === 'active' || cycle?.status === 'harvesting'
    })
    .map((row) => {
      const pond = row.ponds as { code: string; name: string } | null
      const cycle = row.cultivation_cycles as { code: string } | null
      return {
        id: String(row.id),
        label: `${cycle?.code ?? 'Siklus'} · ${pond?.code ?? 'Kolam'} (${pond?.name ?? ''})`,
      }
    })

  let items: InventoryRefOption[] = []
  let suppliers: InventoryRefOption[] = []
  let hasCoaAndPeriod = true

  if (isOwner) {
    const [itemRes, supRes, coaRes, periodRes] = await Promise.all([
      supabase
        .from('master_items')
        .select('id, sku, name, kind, pack_factor')
        .eq('farm_id', farmId)
        .eq('active', true)
        .order('sku'),
      supabase
        .from('master_suppliers')
        .select('id, code, name')
        .eq('farm_id', farmId)
        .eq('active', true)
        .order('code'),
      supabase
        .from('chart_of_accounts')
        .select('id', { count: 'exact', head: true })
        .eq('farm_id', farmId)
        .in('code', ['1200', '3100']),
      supabase
        .from('accounting_periods')
        .select('id', { count: 'exact', head: true })
        .eq('farm_id', farmId)
        .eq('status', 'open'),
    ])

    items = ((itemRes.data ?? []) as Array<{ id: string; sku: string; name: string; kind: string; pack_factor: number | null }>).map(
      (i) => {
        const pf = Number(i.pack_factor ?? 1)
        const pack = Number.isFinite(pf) && pf > 0 ? pf : 1
        const packNote = pack > 1 ? ` · ${pack} kg/sak` : ''
        return {
          id: i.id,
          label: `${i.sku} — ${i.name}${packNote}`,
          kind: i.kind,
          packFactor: pack,
        }
      },
    )
    suppliers = ((supRes.data ?? []) as Array<{ id: string; code: string; name: string }>).map(
      (s) => ({ id: s.id, label: `${s.code} — ${s.name}` }),
    )
    hasCoaAndPeriod = (coaRes.count ?? 0) >= 2 && (periodRes.count ?? 0) >= 1
  } else {
    const { data } = await supabase.rpc('list_feed_catalog', { p_farm: farmId })
    items = ((data ?? []) as Array<{ item_id: string; sku: string; name: string }>).map((i) => ({
      id: i.item_id,
      label: `${i.sku} — ${i.name}`,
      kind: 'feed',
    }))
  }

  return { items, locations, suppliers, activeCyclePonds, hasCoaAndPeriod }
}

export async function bootstrapAccountingDefaults(farmId: string, year: number) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('bootstrap_accounting_defaults', {
    p_farm: farmId,
    p_year: year,
  })
  if (error) throw error
  return data
}

export async function postOpeningStock(params: {
  farmId: string
  itemId: string
  locationId: string
  qty: number
  totalValue: number
  eventAt: string
  idempotencyKey: string
  note?: string
}) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('post_opening_stock', {
    p_farm: params.farmId,
    p_item: params.itemId,
    p_location: params.locationId,
    p_qty: params.qty,
    p_total_value: params.totalValue,
    p_event_at: params.eventAt,
    p_key: params.idempotencyKey,
    p_note: params.note || null,
  })
  if (error) throw error
  return data as { journal_id: string; qty_balance?: number; duplicate?: boolean }
}

export async function postPurchaseReceipt(params: {
  farmId: string
  supplierId: string
  itemId: string
  locationId: string
  qtyBase: number
  unitPrice: number
  freightCost: number
  paymentMode: 'cash' | 'credit'
  eventAt: string
  dueDate?: string | null
  idempotencyKey: string
}) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('post_purchase_receipt', {
    p_farm: params.farmId,
    p_supplier: params.supplierId,
    p_item: params.itemId,
    p_location: params.locationId,
    p_qty_base: params.qtyBase,
    p_unit_price: params.unitPrice,
    p_freight_cost: params.freightCost,
    p_payment_mode: params.paymentMode,
    p_event_at: params.eventAt,
    p_due_date: params.dueDate || null,
    p_key: params.idempotencyKey,
  })
  if (error) throw error
  return data as { purchase_id?: string; journal_id: string; qty_balance?: number; duplicate?: boolean }
}

export async function postFeeding(params: {
  farmId: string
  cyclePondId: string
  itemId: string
  locationId: string
  qtyKg: number
  eventAt: string
  idempotencyKey: string
  response?: string
}) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('post_feeding', {
    p_farm: params.farmId,
    p_cycle_pond: params.cyclePondId,
    p_item: params.itemId,
    p_location: params.locationId,
    p_qty: params.qtyKg,
    p_event_at: params.eventAt,
    p_key: params.idempotencyKey,
    p_response: params.response || null,
  })
  if (error) throw error
  return data as { event_id: string; journal_id: string; qty_remaining?: number; duplicate?: boolean }
}

export function generateIdempotencyKey(prefix: string): string {
  const id = typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
  return `${prefix}-${id}`
}

function makeCode(name: string, prefix: string): string {
  const slug = name
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 14)
  return slug || `${prefix}-${Math.floor(100 + Math.random() * 900)}`
}

export async function quickCreateItem(params: {
  farmId: string
  name: string
  sku?: string
  kind?: 'feed' | 'seed' | 'treatment' | 'supply'
  packFactor?: number
}): Promise<InventoryRefOption> {
  const supabase = getSupabaseClient()

  // Ensure a base 'kg' unit exists automatically so users don't get stuck setting up units first
  let unitId: string | null = null
  const { data: units } = await supabase
    .from('master_units')
    .select('id, code')
    .eq('farm_id', params.farmId)
    .eq('active', true)

  const unitRows = (units ?? []) as Array<{ id: string; code: string }>
  const kgUnit = unitRows.find((u) => u.code.toLowerCase() === 'kg') ?? unitRows[0]

  if (kgUnit) {
    unitId = kgUnit.id
  } else {
    const { data: createdUnit, error: unitErr } = await supabase.rpc('upsert_master_unit', {
      p_farm: params.farmId,
      p_id: null,
      p_code: 'kg',
      p_dimension: 'mass',
      p_base_factor: 1,
      p_active: true,
    })
    if (unitErr) throw unitErr
    unitId = (createdUnit as { id: string }).id
  }

  const cleanName = params.name.trim()
  const sku = (params.sku?.trim() || makeCode(cleanName, 'ITEM')).toUpperCase()
  const kind = params.kind ?? 'feed'

  const { data, error } = await supabase.rpc('upsert_master_item', {
    p_farm: params.farmId,
    p_id: null,
    p_sku: sku,
    p_kind: kind,
    p_name: cleanName,
    p_base_unit_id: unitId,
    p_pack_factor: params.packFactor && params.packFactor > 0 ? params.packFactor : 1,
    p_protein_pct: null,
    p_reference_price: null,
    p_active: true,
  })
  if (error) throw error
  const id = (data as { id: string }).id
  const pack = params.packFactor && params.packFactor > 0 ? params.packFactor : 1
  const packNote = pack > 1 ? ` · ${pack} kg/sak` : ''
  return { id, label: `${sku} — ${cleanName}${packNote}`, kind, packFactor: pack }
}

export async function quickCreateLocation(params: {
  farmId: string
  name: string
  code?: string
}): Promise<InventoryRefOption> {
  const supabase = getSupabaseClient()
  const cleanName = params.name.trim()
  const code = (params.code?.trim() || makeCode(cleanName, 'GDG')).toUpperCase()

  const { data, error } = await supabase.rpc('upsert_inventory_location', {
    p_farm: params.farmId,
    p_id: null,
    p_code: code,
    p_name: cleanName,
    p_active: true,
  })
  if (error) throw error
  const id = (data as { id: string }).id
  return { id, label: `${code} — ${cleanName}` }
}

export async function quickCreateSupplier(params: {
  farmId: string
  name: string
  contact?: string
}): Promise<InventoryRefOption> {
  const supabase = getSupabaseClient()
  const cleanName = params.name.trim()
  const code = makeCode(cleanName, 'SUP')

  const { data, error } = await supabase.rpc('upsert_master_supplier', {
    p_farm: params.farmId,
    p_id: null,
    p_code: code,
    p_name: cleanName,
    p_contact: params.contact?.trim() || null,
    p_address: null,
    p_active: true,
  })
  if (error) throw error
  const id = (data as { id: string }).id
  return { id, label: `${code} — ${cleanName}` }
}
