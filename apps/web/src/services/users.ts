import { getSupabaseClient } from './supabase'
import type { FarmRole } from '@/types/database'

export interface ManagedMemberRow {
  member_id: string
  user_id: string
  display_name: string
  email: string
  email_verified: boolean
  role: FarmRole
  active: boolean
  created_at: string
}

export function roleDisplayLabel(role: FarmRole): string {
  return role === 'owner' ? 'CEO / Owner' : 'Admin / Operator'
}

export async function listFarmMembersAdmin(farmId: string): Promise<ManagedMemberRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_farm_members_admin', { p_farm: farmId })
  if (error) throw error
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    member_id: String(r.member_id),
    user_id: String(r.user_id),
    display_name: String(r.display_name ?? ''),
    email: String(r.email ?? ''),
    email_verified: Boolean(r.email_verified),
    role: String(r.role) as FarmRole,
    active: Boolean(r.active),
    created_at: String(r.created_at),
  }))
}

export async function addFarmMemberByEmail(params: {
  farmId: string
  email: string
  role: FarmRole
  displayName?: string
}) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('add_farm_member_by_email', {
    p_farm: params.farmId,
    p_email: params.email.trim().toLowerCase(),
    p_role: params.role,
    p_display_name: params.displayName?.trim() || null,
  })
  if (error) throw error
  return data as { member_id: string; user_id: string; role: FarmRole; active: boolean }
}

export async function updateFarmMember(params: {
  farmId: string
  memberId: string
  role: FarmRole
  active: boolean
}) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('update_farm_member', {
    p_farm: params.farmId,
    p_member_id: params.memberId,
    p_role: params.role,
    p_active: params.active,
  })
  if (error) throw error
  return data
}

export async function createFarmForOwner(params: {
  name: string
  timezone: string
  displayName?: string
}) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('create_farm_for_owner', {
    p_name: params.name.trim(),
    p_timezone: params.timezone,
    p_currency: 'IDR',
    p_display_name: params.displayName?.trim() || null,
  })
  if (error) throw error
  return data as { farm_id: string; farm_name: string; member_id: string; role: FarmRole }
}
