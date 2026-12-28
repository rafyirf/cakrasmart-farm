import { getSupabaseClient } from './supabase'
import { generateIdempotencyKey } from './inventory'

export type PayableKind = 'purchase' | 'expense' | 'stocking'
export type PayableStatus = 'open' | 'partial' | 'settled'

export interface PayableRow {
  payable_id: string
  payable_kind: PayableKind
  code: string
  party_name: string
  description: string
  event_date: string
  due_date: string | null
  amount: number
  paid_amount: number
  remaining_amount: number
  status: PayableStatus
  is_overdue: boolean
}

export interface FinanceSummary {
  cash_balance: number
  inventory_value: number
  wip_value: number
  revenue_total: number
  expense_total: number
  profit_est: number
  payable_total: number
  payable_overdue: number
  payable_count: number
  overdue_count: number
}

export interface JournalEntrySummary {
  id: string
  code: string
  source_type: string
  event_at: string
  status: string
  total_debit: number
  description: string
}

export async function listPayables(farmId: string): Promise<PayableRow[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('list_payables', { p_farm: farmId })
  if (error) throw error
  return ((data ?? []) as Array<Record<string, unknown>>).map((r) => ({
    payable_id: String(r.payable_id),
    payable_kind: String(r.payable_kind) as PayableKind,
    code: String(r.code),
    party_name: String(r.party_name),
    description: String(r.description),
    event_date: String(r.event_date),
    due_date: r.due_date ? String(r.due_date) : null,
    amount: Number(r.amount ?? 0),
    paid_amount: Number(r.paid_amount ?? 0),
    remaining_amount: Number(r.remaining_amount ?? 0),
    status: String(r.status) as PayableStatus,
    is_overdue: Boolean(r.is_overdue),
  }))
}

export async function getFinanceSummary(farmId: string): Promise<FinanceSummary> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('get_finance_summary', { p_farm: farmId })
  if (error) throw error
  const d = (data ?? {}) as Record<string, unknown>
  return {
    cash_balance: Number(d.cash_balance ?? 0),
    inventory_value: Number(d.inventory_value ?? 0),
    wip_value: Number(d.wip_value ?? 0),
    revenue_total: Number(d.revenue_total ?? 0),
    expense_total: Number(d.expense_total ?? 0),
    profit_est: Number(d.profit_est ?? 0),
    payable_total: Number(d.payable_total ?? 0),
    payable_overdue: Number(d.payable_overdue ?? 0),
    payable_count: Number(d.payable_count ?? 0),
    overdue_count: Number(d.overdue_count ?? 0),
  }
}

export async function listRecentJournals(farmId: string, limit = 25): Promise<JournalEntrySummary[]> {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase
    .from('journal_entries')
    .select('id, code, source_type, event_at, status, journal_lines ( debit, description )')
    .eq('farm_id', farmId)
    .eq('status', 'posted')
    .order('event_at', { ascending: false })
    .limit(limit)

  if (error) throw error
  return ((data ?? []) as Array<Record<string, unknown>>).map((row) => {
    const lines = (row.journal_lines ?? []) as Array<{ debit?: number; description?: string | null }>
    const totalDebit = lines.reduce((sum, l) => sum + Number(l.debit ?? 0), 0)
    const firstDesc = lines.find((l) => Number(l.debit ?? 0) > 0 && l.description)?.description ?? ''
    return {
      id: String(row.id),
      code: String(row.code),
      source_type: String(row.source_type),
      event_at: String(row.event_at),
      status: String(row.status),
      total_debit: totalDebit,
      description: firstDesc,
    }
  })
}

export async function postExpense(params: {
  farmId: string
  description: string
  amount: number
  paymentMode: 'cash' | 'credit'
  partyName?: string | null
  dueDate?: string | null
  cyclePondId?: string | null
  eventAt: string
}) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('post_expense', {
    p_farm: params.farmId,
    p_description: params.description.trim(),
    p_amount: params.amount,
    p_payment_mode: params.paymentMode,
    p_party_name: params.partyName?.trim() || null,
    p_due_date: params.paymentMode === 'credit' && params.dueDate ? params.dueDate : null,
    p_cycle_pond_id: params.cyclePondId || null,
    p_event_at: params.eventAt,
    p_key: generateIdempotencyKey('exp'),
  })
  if (error) throw error
  return data as { tx_id: string; journal_id: string; payable_id: string | null }
}

export async function postPayablePayment(params: {
  farmId: string
  payableKind: PayableKind
  payableId: string
  amount: number
  paymentDate?: string | null
}) {
  const supabase = getSupabaseClient()
  const { data, error } = await supabase.rpc('post_payable_payment', {
    p_farm: params.farmId,
    p_payable_kind: params.payableKind,
    p_payable_id: params.payableId,
    p_amount: params.amount,
    p_payment_date: params.paymentDate || null,
    p_key: generateIdempotencyKey('pay'),
  })
  if (error) throw error
  return data as { journal_id: string; paid_total: number; remaining: number; status: string }
}
