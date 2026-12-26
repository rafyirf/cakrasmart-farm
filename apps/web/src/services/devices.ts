import { getSupabaseClient } from './supabase'
import type { SafeDeviceRow } from '@/types/database'

export async function listDevicesSafe(farmId: string): Promise<SafeDeviceRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_devices_safe', { p_farm: farmId })
  if (error) throw error
  return (data ?? []) as SafeDeviceRow[]
}
