import { rectangularPondLiters, roundPondLiters } from '@domain/formulas.mjs'
import { getSupabaseClient } from './supabase'
import type { PondLatestRow, PondRow, PondShape, PondStatus } from '@/types/database'

const POND_COLUMNS =
  'id, farm_id, code, name, shape, diameter_m, length_m, width_m, water_depth_m, status, created_at, created_by'

export interface PondUpsertInput {
  farmId: string
  id?: string | null
  code: string
  name: string
  shape: PondShape
  diameterM: number | null
  lengthM: number | null
  widthM: number | null
  waterDepthM: number
  status: PondStatus
}

export function computePondVolumeLiters(pond: {
  shape: PondShape
  diameter_m: number | null
  length_m: number | null
  width_m: number | null
  water_depth_m: number
}): number | null {
  if (pond.shape === 'round' && pond.diameter_m !== null) {
    return roundPondLiters(Number(pond.diameter_m), Number(pond.water_depth_m))
  }
  if (pond.shape === 'rectangular' && pond.length_m !== null && pond.width_m !== null) {
    return rectangularPondLiters(
      Number(pond.length_m),
      Number(pond.width_m),
      Number(pond.water_depth_m),
    )
  }
  return null
}

export async function listPonds(farmId: string, options?: { excludeArchived?: boolean }) {
  const supabase = getSupabaseClient()
  let query = supabase
    .from('ponds')
    .select(POND_COLUMNS)
    .eq('farm_id', farmId)
    .order('code', { ascending: true })

  if (options?.excludeArchived) {
    query = query.neq('status', 'archived')
  }

  const { data, error } = await query
  if (error) throw error
  return (data ?? []) as PondRow[]
}

export async function getPondWithLatest(farmId: string, pondId: string): Promise<{
  pond: PondRow | null
  latest: PondLatestRow | null
}> {
  const supabase = getSupabaseClient()
  const [pondRes, latestRes] = await Promise.all([
    supabase
      .from('ponds')
      .select(POND_COLUMNS)
      .eq('farm_id', farmId)
      .eq('id', pondId)
      .maybeSingle(),
    supabase
      .from('pond_latest')
      .select('*')
      .eq('farm_id', farmId)
      .eq('pond_id', pondId)
      .maybeSingle(),
  ])

  if (pondRes.error) throw pondRes.error
  if (latestRes.error) throw latestRes.error

  return {
    pond: (pondRes.data as PondRow | null) ?? null,
    latest: (latestRes.data as PondLatestRow | null) ?? null,
  }
}

export async function upsertPond(input: PondUpsertInput): Promise<{ id: string; action: string }> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('upsert_pond', {
    p_farm: input.farmId,
    p_id: input.id ?? null,
    p_code: input.code.trim().toUpperCase(),
    p_name: input.name.trim(),
    p_shape: input.shape,
    p_diameter_m: input.shape === 'round' ? input.diameterM : null,
    p_length_m: input.shape === 'rectangular' ? input.lengthM : null,
    p_width_m: input.shape === 'rectangular' ? input.widthM : null,
    p_water_depth_m: input.waterDepthM,
    p_status: input.status,
  })
  if (error) throw error
  return data as { id: string; action: string }
}

export function isRpcNotDeployedError(err: unknown, rpcName: string): boolean {
  if (!err || typeof err !== 'object') return false
  const record = err as { code?: unknown; message?: unknown }
  const msg = typeof record.message === 'string' ? record.message : ''
  return record.code === 'PGRST202' || msg.includes(rpcName)
}
