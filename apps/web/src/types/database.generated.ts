export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      accounting_periods: {
        Row: {
          closed_at: string | null
          created_at: string
          created_by: string | null
          end_date: string
          farm_id: string
          id: string
          start_date: string
          status: string
        }
        ComputedFields: never
        Insert: {
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          end_date: string
          farm_id: string
          id?: string
          start_date: string
          status?: string
        }
        Update: {
          closed_at?: string | null
          created_at?: string
          created_by?: string | null
          end_date?: string
          farm_id?: string
          id?: string
          start_date?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "accounting_periods_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      alerts: {
        Row: {
          acknowledged_at: string | null
          created_at: string
          created_by: string | null
          device_id: string | null
          farm_id: string
          first_at: string
          id: string
          last_at: string
          parameter: string | null
          pond_id: string | null
          resolved_at: string | null
          rule_key: string
          severity: string
          status: string
        }
        ComputedFields: never
        Insert: {
          acknowledged_at?: string | null
          created_at?: string
          created_by?: string | null
          device_id?: string | null
          farm_id: string
          first_at: string
          id?: string
          last_at: string
          parameter?: string | null
          pond_id?: string | null
          resolved_at?: string | null
          rule_key: string
          severity: string
          status?: string
        }
        Update: {
          acknowledged_at?: string | null
          created_at?: string
          created_by?: string | null
          device_id?: string | null
          farm_id?: string
          first_at?: string
          id?: string
          last_at?: string
          parameter?: string | null
          pond_id?: string | null
          resolved_at?: string | null
          rule_key?: string
          severity?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "alerts_farm_id_device_id_fkey"
            columns: ["farm_id", "device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "alerts_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "alerts_farm_id_pond_id_fkey"
            columns: ["farm_id", "pond_id"]
            isOneToOne: false
            referencedRelation: "ponds"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      asset_depreciations: {
        Row: {
          amount: number
          asset_id: string
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          journal_id: string
          period: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          asset_id: string
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          journal_id: string
          period: string
        }
        Update: {
          amount?: number
          asset_id?: string
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          journal_id?: string
          period?: string
        }
        Relationships: [
          {
            foreignKeyName: "asset_depreciations_farm_id_asset_id_fkey"
            columns: ["farm_id", "asset_id"]
            isOneToOne: false
            referencedRelation: "fixed_assets"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "asset_depreciations_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "asset_depreciations_farm_id_journal_id_fkey"
            columns: ["farm_id", "journal_id"]
            isOneToOne: false
            referencedRelation: "journal_entries"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      audit_logs: {
        Row: {
          action: string
          actor_id: string | null
          actor_type: string
          after_data: Json | null
          before_data: Json | null
          created_at: string
          created_by: string | null
          entity_id: string | null
          entity_type: string
          farm_id: string
          id: string
          occurred_at: string
          reason: string | null
        }
        ComputedFields: never
        Insert: {
          action: string
          actor_id?: string | null
          actor_type: string
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          created_by?: string | null
          entity_id?: string | null
          entity_type: string
          farm_id: string
          id?: string
          occurred_at?: string
          reason?: string | null
        }
        Update: {
          action?: string
          actor_id?: string | null
          actor_type?: string
          after_data?: Json | null
          before_data?: Json | null
          created_at?: string
          created_by?: string | null
          entity_id?: string | null
          entity_type?: string
          farm_id?: string
          id?: string
          occurred_at?: string
          reason?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "audit_logs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      chart_of_accounts: {
        Row: {
          active: boolean
          code: string
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          kind: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          kind: string
          name: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          kind?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "chart_of_accounts_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      cost_pools: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          method: string
          period_end: string
          period_start: string
          source_journal_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          method: string
          period_end: string
          period_start: string
          source_journal_id: string
          status?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          method?: string
          period_end?: string
          period_start?: string
          source_journal_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "cost_pools_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cost_pools_farm_id_source_journal_id_fkey"
            columns: ["farm_id", "source_journal_id"]
            isOneToOne: false
            referencedRelation: "journal_entries"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      cultivation_cycles: {
        Row: {
          actual_end: string | null
          actual_start: string | null
          code: string
          created_at: string
          created_by: string | null
          farm_id: string
          fish_type_id: string
          id: string
          planned_end: string | null
          planned_start: string | null
          status: string
          target_abw_g: number | null
          target_fcr: number | null
          target_sr: number | null
        }
        ComputedFields: never
        Insert: {
          actual_end?: string | null
          actual_start?: string | null
          code: string
          created_at?: string
          created_by?: string | null
          farm_id: string
          fish_type_id: string
          id?: string
          planned_end?: string | null
          planned_start?: string | null
          status?: string
          target_abw_g?: number | null
          target_fcr?: number | null
          target_sr?: number | null
        }
        Update: {
          actual_end?: string | null
          actual_start?: string | null
          code?: string
          created_at?: string
          created_by?: string | null
          farm_id?: string
          fish_type_id?: string
          id?: string
          planned_end?: string | null
          planned_start?: string | null
          status?: string
          target_abw_g?: number | null
          target_fcr?: number | null
          target_sr?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "cultivation_cycles_farm_id_fish_type_id_fkey"
            columns: ["farm_id", "fish_type_id"]
            isOneToOne: false
            referencedRelation: "master_fish_types"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "cultivation_cycles_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      cycle_budget_items: {
        Row: {
          budget_id: string
          category_id: string
          created_at: string
          created_by: string | null
          cycle_pond_id: string | null
          farm_id: string
          id: string
          planned_qty: number
          planned_total: number
          planned_unit_cost: number
        }
        ComputedFields: never
        Insert: {
          budget_id: string
          category_id: string
          created_at?: string
          created_by?: string | null
          cycle_pond_id?: string | null
          farm_id: string
          id?: string
          planned_qty: number
          planned_total: number
          planned_unit_cost: number
        }
        Update: {
          budget_id?: string
          category_id?: string
          created_at?: string
          created_by?: string | null
          cycle_pond_id?: string | null
          farm_id?: string
          id?: string
          planned_qty?: number
          planned_total?: number
          planned_unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "cycle_budget_items_farm_id_budget_id_fkey"
            columns: ["farm_id", "budget_id"]
            isOneToOne: false
            referencedRelation: "cycle_budgets"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "cycle_budget_items_farm_id_category_id_fkey"
            columns: ["farm_id", "category_id"]
            isOneToOne: false
            referencedRelation: "master_categories"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "cycle_budget_items_farm_id_cycle_pond_id_fkey"
            columns: ["farm_id", "cycle_pond_id"]
            isOneToOne: false
            referencedRelation: "cycle_ponds"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "cycle_budget_items_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      cycle_budgets: {
        Row: {
          approved_at: string | null
          created_at: string
          created_by: string | null
          cycle_id: string
          farm_id: string
          id: string
          status: string
          version: number
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          created_at?: string
          created_by?: string | null
          cycle_id: string
          farm_id: string
          id?: string
          status?: string
          version: number
        }
        Update: {
          approved_at?: string | null
          created_at?: string
          created_by?: string | null
          cycle_id?: string
          farm_id?: string
          id?: string
          status?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "cycle_budgets_farm_id_cycle_id_fkey"
            columns: ["farm_id", "cycle_id"]
            isOneToOne: false
            referencedRelation: "cultivation_cycles"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "cycle_budgets_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      cycle_cost_allocations: {
        Row: {
          allocated_value: number
          created_at: string
          created_by: string | null
          cycle_id: string
          cycle_pond_id: string
          farm_id: string
          id: string
          journal_id: string | null
          pool_id: string
          weight_snapshot: number
        }
        ComputedFields: never
        Insert: {
          allocated_value: number
          created_at?: string
          created_by?: string | null
          cycle_id: string
          cycle_pond_id: string
          farm_id: string
          id?: string
          journal_id?: string | null
          pool_id: string
          weight_snapshot: number
        }
        Update: {
          allocated_value?: number
          created_at?: string
          created_by?: string | null
          cycle_id?: string
          cycle_pond_id?: string
          farm_id?: string
          id?: string
          journal_id?: string | null
          pool_id?: string
          weight_snapshot?: number
        }
        Relationships: [
          {
            foreignKeyName: "cycle_cost_allocations_farm_id_cycle_id_fkey"
            columns: ["farm_id", "cycle_id"]
            isOneToOne: false
            referencedRelation: "cultivation_cycles"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "cycle_cost_allocations_farm_id_cycle_pond_id_cycle_id_fkey"
            columns: ["farm_id", "cycle_pond_id", "cycle_id"]
            isOneToOne: false
            referencedRelation: "cycle_ponds"
            referencedColumns: ["farm_id", "id", "cycle_id"]
          },
          {
            foreignKeyName: "cycle_cost_allocations_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_cost_allocations_farm_id_journal_id_fkey"
            columns: ["farm_id", "journal_id"]
            isOneToOne: false
            referencedRelation: "journal_entries"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "cycle_cost_allocations_farm_id_pool_id_fkey"
            columns: ["farm_id", "pool_id"]
            isOneToOne: false
            referencedRelation: "cost_pools"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      cycle_financial_snapshots: {
        Row: {
          approved_by: string | null
          as_of: string
          created_at: string
          created_by: string | null
          cycle_id: string
          farm_id: string
          id: string
          metrics: NonNullable<Json>
          status: string
          version: number
        }
        ComputedFields: never
        Insert: {
          approved_by?: string | null
          as_of: string
          created_at?: string
          created_by?: string | null
          cycle_id: string
          farm_id: string
          id?: string
          metrics: NonNullable<Json>
          status: string
          version: number
        }
        Update: {
          approved_by?: string | null
          as_of?: string
          created_at?: string
          created_by?: string | null
          cycle_id?: string
          farm_id?: string
          id?: string
          metrics?: NonNullable<Json>
          status?: string
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "cycle_financial_snapshots_farm_id_cycle_id_fkey"
            columns: ["farm_id", "cycle_id"]
            isOneToOne: false
            referencedRelation: "cultivation_cycles"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "cycle_financial_snapshots_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      cycle_ponds: {
        Row: {
          created_at: string
          created_by: string | null
          cycle_id: string
          end_at: string | null
          farm_id: string
          id: string
          pond_id: string
          start_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          cycle_id: string
          end_at?: string | null
          farm_id: string
          id?: string
          pond_id: string
          start_at: string
          status?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          cycle_id?: string
          end_at?: string | null
          farm_id?: string
          id?: string
          pond_id?: string
          start_at?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "cycle_ponds_farm_id_cycle_id_fkey"
            columns: ["farm_id", "cycle_id"]
            isOneToOne: false
            referencedRelation: "cultivation_cycles"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "cycle_ponds_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "cycle_ponds_farm_id_pond_id_fkey"
            columns: ["farm_id", "pond_id"]
            isOneToOne: false
            referencedRelation: "ponds"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      devices: {
        Row: {
          code: string
          config_version: number
          created_at: string
          created_by: string | null
          farm_id: string
          firmware_version: string | null
          id: string
          last_seen: string | null
          status: string
          token_hash: string | null
        }
        ComputedFields: never
        Insert: {
          code: string
          config_version?: number
          created_at?: string
          created_by?: string | null
          farm_id: string
          firmware_version?: string | null
          id?: string
          last_seen?: string | null
          status?: string
          token_hash?: string | null
        }
        Update: {
          code?: string
          config_version?: number
          created_at?: string
          created_by?: string | null
          farm_id?: string
          firmware_version?: string | null
          id?: string
          last_seen?: string | null
          status?: string
          token_hash?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "devices_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      farm_members: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          role: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "farm_members_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      farms: {
        Row: {
          created_at: string
          currency: string
          id: string
          name: string
          timezone: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          currency?: string
          id?: string
          name: string
          timezone?: string
        }
        Update: {
          created_at?: string
          currency?: string
          id?: string
          name?: string
          timezone?: string
        }
        Relationships: []
      }
      feeding_logs: {
        Row: {
          cost_total: number
          created_at: string
          created_by: string | null
          cycle_pond_id: string
          event_at: string
          farm_id: string
          id: string
          idempotency_key: string
          item_id: string
          journal_id: string | null
          location_id: string
          qty_kg: number
          request_hash: string
          response: string | null
          status: string
          unit_cost: number
        }
        ComputedFields: never
        Insert: {
          cost_total: number
          created_at?: string
          created_by?: string | null
          cycle_pond_id: string
          event_at: string
          farm_id: string
          id?: string
          idempotency_key: string
          item_id: string
          journal_id?: string | null
          location_id: string
          qty_kg: number
          request_hash: string
          response?: string | null
          status?: string
          unit_cost: number
        }
        Update: {
          cost_total?: number
          created_at?: string
          created_by?: string | null
          cycle_pond_id?: string
          event_at?: string
          farm_id?: string
          id?: string
          idempotency_key?: string
          item_id?: string
          journal_id?: string | null
          location_id?: string
          qty_kg?: number
          request_hash?: string
          response?: string | null
          status?: string
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "feeding_logs_farm_id_cycle_pond_id_fkey"
            columns: ["farm_id", "cycle_pond_id"]
            isOneToOne: false
            referencedRelation: "cycle_ponds"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "feeding_logs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feeding_logs_farm_id_item_id_fkey"
            columns: ["farm_id", "item_id"]
            isOneToOne: false
            referencedRelation: "master_items"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "feeding_logs_farm_id_journal_id_fkey"
            columns: ["farm_id", "journal_id"]
            isOneToOne: false
            referencedRelation: "journal_entries"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "feeding_logs_farm_id_location_id_fkey"
            columns: ["farm_id", "location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      feeding_schedules: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          cycle_pond_id: string
          farm_id: string
          id: string
          item_id: string
          target_qty_kg: number | null
          target_rate: number | null
          time_local: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          cycle_pond_id: string
          farm_id: string
          id?: string
          item_id: string
          target_qty_kg?: number | null
          target_rate?: number | null
          time_local: string
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          cycle_pond_id?: string
          farm_id?: string
          id?: string
          item_id?: string
          target_qty_kg?: number | null
          target_rate?: number | null
          time_local?: string
        }
        Relationships: [
          {
            foreignKeyName: "feeding_schedules_farm_id_cycle_pond_id_fkey"
            columns: ["farm_id", "cycle_pond_id"]
            isOneToOne: false
            referencedRelation: "cycle_ponds"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "feeding_schedules_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "feeding_schedules_farm_id_item_id_fkey"
            columns: ["farm_id", "item_id"]
            isOneToOne: false
            referencedRelation: "master_items"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      financial_accounts: {
        Row: {
          account_id: string
          active: boolean
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          active?: boolean
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          name: string
        }
        Update: {
          account_id?: string
          active?: boolean
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_accounts_farm_id_account_id_fkey"
            columns: ["farm_id", "account_id"]
            isOneToOne: false
            referencedRelation: "chart_of_accounts"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "financial_accounts_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      financial_transactions: {
        Row: {
          amount: number
          attachment_path: string | null
          category_id: string | null
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          journal_id: string | null
          source_id: string
          source_type: string
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          attachment_path?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          journal_id?: string | null
          source_id: string
          source_type: string
          status?: string
        }
        Update: {
          amount?: number
          attachment_path?: string | null
          category_id?: string | null
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          journal_id?: string | null
          source_id?: string
          source_type?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "financial_transactions_farm_id_category_id_fkey"
            columns: ["farm_id", "category_id"]
            isOneToOne: false
            referencedRelation: "master_categories"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "financial_transactions_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "financial_transactions_farm_id_journal_id_fkey"
            columns: ["farm_id", "journal_id"]
            isOneToOne: false
            referencedRelation: "journal_entries"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      fish_events: {
        Row: {
          biomass_kg: number | null
          created_at: string
          created_by: string | null
          cycle_pond_id: string
          event_at: string
          farm_id: string
          id: string
          kind: string
          posted_at: string
          signed_count: number
          source_id: string
          source_type: string
        }
        ComputedFields: never
        Insert: {
          biomass_kg?: number | null
          created_at?: string
          created_by?: string | null
          cycle_pond_id: string
          event_at: string
          farm_id: string
          id?: string
          kind: string
          posted_at?: string
          signed_count: number
          source_id: string
          source_type: string
        }
        Update: {
          biomass_kg?: number | null
          created_at?: string
          created_by?: string | null
          cycle_pond_id?: string
          event_at?: string
          farm_id?: string
          id?: string
          kind?: string
          posted_at?: string
          signed_count?: number
          source_id?: string
          source_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "fish_events_farm_id_cycle_pond_id_fkey"
            columns: ["farm_id", "cycle_pond_id"]
            isOneToOne: false
            referencedRelation: "cycle_ponds"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "fish_events_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      fish_sampling: {
        Row: {
          created_at: string
          created_by: string | null
          cycle_pond_id: string
          event_at: string
          farm_id: string
          id: string
          method: string | null
          notes: string | null
          sample_count: number
          total_g: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          cycle_pond_id: string
          event_at: string
          farm_id: string
          id?: string
          method?: string | null
          notes?: string | null
          sample_count: number
          total_g: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          cycle_pond_id?: string
          event_at?: string
          farm_id?: string
          id?: string
          method?: string | null
          notes?: string | null
          sample_count?: number
          total_g?: number
        }
        Relationships: [
          {
            foreignKeyName: "fish_sampling_farm_id_cycle_pond_id_fkey"
            columns: ["farm_id", "cycle_pond_id"]
            isOneToOne: false
            referencedRelation: "cycle_ponds"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "fish_sampling_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      fish_transfers: {
        Row: {
          biomass_kg: number
          cost: number | null
          count: number
          created_at: string
          created_by: string | null
          destination_cycle_pond_id: string
          event_at: string
          farm_id: string
          id: string
          source_cycle_pond_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          biomass_kg: number
          cost?: number | null
          count: number
          created_at?: string
          created_by?: string | null
          destination_cycle_pond_id: string
          event_at: string
          farm_id: string
          id?: string
          source_cycle_pond_id: string
          status?: string
        }
        Update: {
          biomass_kg?: number
          cost?: number | null
          count?: number
          created_at?: string
          created_by?: string | null
          destination_cycle_pond_id?: string
          event_at?: string
          farm_id?: string
          id?: string
          source_cycle_pond_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "fish_transfers_farm_id_destination_cycle_pond_id_fkey"
            columns: ["farm_id", "destination_cycle_pond_id"]
            isOneToOne: false
            referencedRelation: "cycle_ponds"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "fish_transfers_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fish_transfers_farm_id_source_cycle_pond_id_fkey"
            columns: ["farm_id", "source_cycle_pond_id"]
            isOneToOne: false
            referencedRelation: "cycle_ponds"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      fixed_assets: {
        Row: {
          code: string
          cost: number
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          in_service_date: string
          name: string
          pond_id: string | null
          residual: number
          status: string
          useful_months: number
        }
        ComputedFields: never
        Insert: {
          code: string
          cost: number
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          in_service_date: string
          name: string
          pond_id?: string | null
          residual: number
          status?: string
          useful_months: number
        }
        Update: {
          code?: string
          cost?: number
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          in_service_date?: string
          name?: string
          pond_id?: string | null
          residual?: number
          status?: string
          useful_months?: number
        }
        Relationships: [
          {
            foreignKeyName: "fixed_assets_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "fixed_assets_farm_id_pond_id_fkey"
            columns: ["farm_id", "pond_id"]
            isOneToOne: false
            referencedRelation: "ponds"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      harvest_logs: {
        Row: {
          count: number
          count_quality: string
          created_at: string
          created_by: string | null
          cycle_pond_id: string
          event_at: string
          farm_id: string
          grade: string | null
          id: string
          net_kg: number
          status: string
        }
        ComputedFields: never
        Insert: {
          count: number
          count_quality: string
          created_at?: string
          created_by?: string | null
          cycle_pond_id: string
          event_at: string
          farm_id: string
          grade?: string | null
          id?: string
          net_kg: number
          status?: string
        }
        Update: {
          count?: number
          count_quality?: string
          created_at?: string
          created_by?: string | null
          cycle_pond_id?: string
          event_at?: string
          farm_id?: string
          grade?: string | null
          id?: string
          net_kg?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "harvest_logs_farm_id_cycle_pond_id_fkey"
            columns: ["farm_id", "cycle_pond_id"]
            isOneToOne: false
            referencedRelation: "cycle_ponds"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "harvest_logs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      harvest_lots: {
        Row: {
          cost_remaining: number
          created_at: string
          created_by: string | null
          farm_id: string
          harvest_id: string
          id: string
          qty_initial_kg: number
          qty_remaining_kg: number
        }
        ComputedFields: never
        Insert: {
          cost_remaining: number
          created_at?: string
          created_by?: string | null
          farm_id: string
          harvest_id: string
          id?: string
          qty_initial_kg: number
          qty_remaining_kg: number
        }
        Update: {
          cost_remaining?: number
          created_at?: string
          created_by?: string | null
          farm_id?: string
          harvest_id?: string
          id?: string
          qty_initial_kg?: number
          qty_remaining_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "harvest_lots_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "harvest_lots_farm_id_harvest_id_fkey"
            columns: ["farm_id", "harvest_id"]
            isOneToOne: false
            referencedRelation: "harvest_logs"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      inventory_balances: {
        Row: {
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          item_id: string
          location_id: string
          qty: number
          value: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          item_id: string
          location_id: string
          qty?: number
          value?: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          item_id?: string
          location_id?: string
          qty?: number
          value?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_balances_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_balances_farm_id_item_id_fkey"
            columns: ["farm_id", "item_id"]
            isOneToOne: false
            referencedRelation: "master_items"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "inventory_balances_farm_id_location_id_fkey"
            columns: ["farm_id", "location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      inventory_locations: {
        Row: {
          active: boolean
          code: string
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_locations_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_movements: {
        Row: {
          created_at: string
          created_by: string | null
          event_at: string
          farm_id: string
          id: string
          item_id: string
          journal_id: string
          location_id: string
          qty_signed: number
          source_id: string
          source_type: string
          unit_cost: number
          value_signed: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          event_at: string
          farm_id: string
          id?: string
          item_id: string
          journal_id: string
          location_id: string
          qty_signed: number
          source_id: string
          source_type: string
          unit_cost: number
          value_signed: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          event_at?: string
          farm_id?: string
          id?: string
          item_id?: string
          journal_id?: string
          location_id?: string
          qty_signed?: number
          source_id?: string
          source_type?: string
          unit_cost?: number
          value_signed?: number
        }
        Relationships: [
          {
            foreignKeyName: "inventory_movements_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_movements_farm_id_item_id_fkey"
            columns: ["farm_id", "item_id"]
            isOneToOne: false
            referencedRelation: "master_items"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "inventory_movements_farm_id_journal_id_fkey"
            columns: ["farm_id", "journal_id"]
            isOneToOne: false
            referencedRelation: "journal_entries"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "inventory_movements_farm_id_location_id_fkey"
            columns: ["farm_id", "location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      invoices: {
        Row: {
          amount: number
          created_at: string
          created_by: string | null
          direction: string
          due_date: string | null
          farm_id: string
          id: string
          purchase_id: string | null
          sale_id: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          created_by?: string | null
          direction: string
          due_date?: string | null
          farm_id: string
          id?: string
          purchase_id?: string | null
          sale_id?: string | null
          status?: string
        }
        Update: {
          amount?: number
          created_at?: string
          created_by?: string | null
          direction?: string
          due_date?: string | null
          farm_id?: string
          id?: string
          purchase_id?: string | null
          sale_id?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "invoices_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "invoices_farm_id_purchase_id_fkey"
            columns: ["farm_id", "purchase_id"]
            isOneToOne: true
            referencedRelation: "purchase_orders"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "invoices_farm_id_sale_id_fkey"
            columns: ["farm_id", "sale_id"]
            isOneToOne: true
            referencedRelation: "sales_orders"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      journal_entries: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          event_at: string
          farm_id: string
          id: string
          idempotency_key: string
          posted_at: string | null
          reversed_from: string | null
          source_id: string
          source_type: string
          status: string
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          event_at: string
          farm_id: string
          id?: string
          idempotency_key: string
          posted_at?: string | null
          reversed_from?: string | null
          source_id: string
          source_type: string
          status?: string
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          event_at?: string
          farm_id?: string
          id?: string
          idempotency_key?: string
          posted_at?: string | null
          reversed_from?: string | null
          source_id?: string
          source_type?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_entries_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_entries_farm_id_reversed_from_fkey"
            columns: ["farm_id", "reversed_from"]
            isOneToOne: true
            referencedRelation: "journal_entries"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      journal_lines: {
        Row: {
          account_id: string
          created_at: string
          created_by: string | null
          credit: number
          cycle_id: string | null
          cycle_pond_id: string | null
          debit: number
          description: string | null
          farm_id: string
          id: string
          journal_id: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          created_at?: string
          created_by?: string | null
          credit?: number
          cycle_id?: string | null
          cycle_pond_id?: string | null
          debit?: number
          description?: string | null
          farm_id: string
          id?: string
          journal_id: string
        }
        Update: {
          account_id?: string
          created_at?: string
          created_by?: string | null
          credit?: number
          cycle_id?: string | null
          cycle_pond_id?: string | null
          debit?: number
          description?: string | null
          farm_id?: string
          id?: string
          journal_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "journal_lines_farm_id_account_id_fkey"
            columns: ["farm_id", "account_id"]
            isOneToOne: false
            referencedRelation: "chart_of_accounts"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "journal_lines_farm_id_cycle_id_fkey"
            columns: ["farm_id", "cycle_id"]
            isOneToOne: false
            referencedRelation: "cultivation_cycles"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "journal_lines_farm_id_cycle_pond_id_cycle_id_fkey"
            columns: ["farm_id", "cycle_pond_id", "cycle_id"]
            isOneToOne: false
            referencedRelation: "cycle_ponds"
            referencedColumns: ["farm_id", "id", "cycle_id"]
          },
          {
            foreignKeyName: "journal_lines_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "journal_lines_farm_id_journal_id_fkey"
            columns: ["farm_id", "journal_id"]
            isOneToOne: false
            referencedRelation: "journal_entries"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      master_categories: {
        Row: {
          active: boolean
          code: string
          created_at: string
          created_by: string | null
          default_account_id: string
          farm_id: string
          id: string
          kind: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          created_by?: string | null
          default_account_id: string
          farm_id: string
          id?: string
          kind: string
          name: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          created_by?: string | null
          default_account_id?: string
          farm_id?: string
          id?: string
          kind?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "master_categories_farm_id_default_account_id_fkey"
            columns: ["farm_id", "default_account_id"]
            isOneToOne: false
            referencedRelation: "chart_of_accounts"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "master_categories_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      master_cultivation_standards: {
        Row: {
          created_at: string
          created_by: string | null
          effective_from: string
          farm_id: string
          feeding_rate: number | null
          fish_type_id: string
          id: string
          phase: string
          size_max_g: number | null
          size_min_g: number | null
          target_fcr: number | null
          target_sr: number | null
          version: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          effective_from: string
          farm_id: string
          feeding_rate?: number | null
          fish_type_id: string
          id?: string
          phase: string
          size_max_g?: number | null
          size_min_g?: number | null
          target_fcr?: number | null
          target_sr?: number | null
          version: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          effective_from?: string
          farm_id?: string
          feeding_rate?: number | null
          fish_type_id?: string
          id?: string
          phase?: string
          size_max_g?: number | null
          size_min_g?: number | null
          target_fcr?: number | null
          target_sr?: number | null
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "master_cultivation_standards_farm_id_fish_type_id_fkey"
            columns: ["farm_id", "fish_type_id"]
            isOneToOne: false
            referencedRelation: "master_fish_types"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "master_cultivation_standards_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      master_customers: {
        Row: {
          active: boolean
          address: string | null
          code: string
          contact: string | null
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          code: string
          contact?: string | null
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          address?: string | null
          code?: string
          contact?: string | null
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "master_customers_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      master_fish_types: {
        Row: {
          active: boolean
          code: string
          created_at: string
          created_by: string | null
          default_weight_g: number | null
          farm_id: string
          id: string
          size_label: string | null
          species: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          created_by?: string | null
          default_weight_g?: number | null
          farm_id: string
          id?: string
          size_label?: string | null
          species: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          created_by?: string | null
          default_weight_g?: number | null
          farm_id?: string
          id?: string
          size_label?: string | null
          species?: string
        }
        Relationships: [
          {
            foreignKeyName: "master_fish_types_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      master_items: {
        Row: {
          active: boolean
          base_unit_id: string
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          kind: string
          name: string
          pack_factor: number
          protein_pct: number | null
          reference_price: number | null
          sku: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          base_unit_id: string
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          kind: string
          name: string
          pack_factor?: number
          protein_pct?: number | null
          reference_price?: number | null
          sku: string
        }
        Update: {
          active?: boolean
          base_unit_id?: string
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          kind?: string
          name?: string
          pack_factor?: number
          protein_pct?: number | null
          reference_price?: number | null
          sku?: string
        }
        Relationships: [
          {
            foreignKeyName: "master_items_farm_id_base_unit_id_fkey"
            columns: ["farm_id", "base_unit_id"]
            isOneToOne: false
            referencedRelation: "master_units"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "master_items_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      master_payment_methods: {
        Row: {
          active: boolean
          code: string
          created_at: string
          created_by: string | null
          farm_id: string
          financial_account_id: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          code: string
          created_at?: string
          created_by?: string | null
          farm_id: string
          financial_account_id: string
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          code?: string
          created_at?: string
          created_by?: string | null
          farm_id?: string
          financial_account_id?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "master_payment_methods_farm_id_financial_account_id_fkey"
            columns: ["farm_id", "financial_account_id"]
            isOneToOne: false
            referencedRelation: "financial_accounts"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "master_payment_methods_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      master_suppliers: {
        Row: {
          active: boolean
          address: string | null
          code: string
          contact: string | null
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          address?: string | null
          code: string
          contact?: string | null
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          name: string
        }
        Update: {
          active?: boolean
          address?: string | null
          code?: string
          contact?: string | null
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          name?: string
        }
        Relationships: [
          {
            foreignKeyName: "master_suppliers_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      master_units: {
        Row: {
          active: boolean
          base_factor: number
          code: string
          created_at: string
          created_by: string | null
          dimension: string
          farm_id: string
          id: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          base_factor: number
          code: string
          created_at?: string
          created_by?: string | null
          dimension: string
          farm_id: string
          id?: string
        }
        Update: {
          active?: boolean
          base_factor?: number
          code?: string
          created_at?: string
          created_by?: string | null
          dimension?: string
          farm_id?: string
          id?: string
        }
        Relationships: [
          {
            foreignKeyName: "master_units_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      mortality_logs: {
        Row: {
          biomass_kg: number | null
          cause_note: string | null
          count: number
          created_at: string
          created_by: string | null
          cycle_pond_id: string
          event_at: string
          farm_id: string
          id: string
          media_path: string | null
        }
        ComputedFields: never
        Insert: {
          biomass_kg?: number | null
          cause_note?: string | null
          count: number
          created_at?: string
          created_by?: string | null
          cycle_pond_id: string
          event_at: string
          farm_id: string
          id?: string
          media_path?: string | null
        }
        Update: {
          biomass_kg?: number | null
          cause_note?: string | null
          count?: number
          created_at?: string
          created_by?: string | null
          cycle_pond_id?: string
          event_at?: string
          farm_id?: string
          id?: string
          media_path?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "mortality_logs_farm_id_cycle_pond_id_fkey"
            columns: ["farm_id", "cycle_pond_id"]
            isOneToOne: false
            referencedRelation: "cycle_ponds"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "mortality_logs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      payments: {
        Row: {
          account_id: string
          amount: number
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          invoice_id: string
          journal_id: string
          payment_date: string
        }
        ComputedFields: never
        Insert: {
          account_id: string
          amount: number
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          invoice_id: string
          journal_id: string
          payment_date: string
        }
        Update: {
          account_id?: string
          amount?: number
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          invoice_id?: string
          journal_id?: string
          payment_date?: string
        }
        Relationships: [
          {
            foreignKeyName: "payments_farm_id_account_id_fkey"
            columns: ["farm_id", "account_id"]
            isOneToOne: false
            referencedRelation: "financial_accounts"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "payments_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "payments_farm_id_invoice_id_fkey"
            columns: ["farm_id", "invoice_id"]
            isOneToOne: false
            referencedRelation: "invoices"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "payments_farm_id_journal_id_fkey"
            columns: ["farm_id", "journal_id"]
            isOneToOne: false
            referencedRelation: "journal_entries"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      pond_latest: {
        Row: {
          calibration_versions: NonNullable<Json>
          created_at: string
          created_by: string | null
          device_id: string
          farm_id: string
          flags: NonNullable<Json>
          id: string
          measured_at: string
          parameter_status: NonNullable<Json>
          ph: number | null
          pond_id: string
          received_at: string
          sensor_ids: NonNullable<Json>
          tds: number | null
          temperature: number | null
        }
        ComputedFields: never
        Insert: {
          calibration_versions?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          device_id: string
          farm_id: string
          flags?: NonNullable<Json>
          id?: string
          measured_at: string
          parameter_status: NonNullable<Json>
          ph?: number | null
          pond_id: string
          received_at?: string
          sensor_ids: NonNullable<Json>
          tds?: number | null
          temperature?: number | null
        }
        Update: {
          calibration_versions?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          device_id?: string
          farm_id?: string
          flags?: NonNullable<Json>
          id?: string
          measured_at?: string
          parameter_status?: NonNullable<Json>
          ph?: number | null
          pond_id?: string
          received_at?: string
          sensor_ids?: NonNullable<Json>
          tds?: number | null
          temperature?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "pond_latest_farm_id_device_id_fkey"
            columns: ["farm_id", "device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "pond_latest_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "pond_latest_farm_id_pond_id_fkey"
            columns: ["farm_id", "pond_id"]
            isOneToOne: true
            referencedRelation: "ponds"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      ponds: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          diameter_m: number | null
          farm_id: string
          id: string
          length_m: number | null
          name: string
          shape: string
          status: string
          water_depth_m: number
          width_m: number | null
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          diameter_m?: number | null
          farm_id: string
          id?: string
          length_m?: number | null
          name: string
          shape: string
          status?: string
          water_depth_m: number
          width_m?: number | null
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          diameter_m?: number | null
          farm_id?: string
          id?: string
          length_m?: number | null
          name?: string
          shape?: string
          status?: string
          water_depth_m?: number
          width_m?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "ponds_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          display_name: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_name: string
          user_id: string
        }
        Update: {
          created_at?: string
          display_name?: string
          user_id?: string
        }
        Relationships: []
      }
      purchase_items: {
        Row: {
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          item_id: string
          landed_cost: number
          location_id: string
          purchase_id: string
          qty_base: number
          unit_price: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          item_id: string
          landed_cost: number
          location_id: string
          purchase_id: string
          qty_base: number
          unit_price: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          item_id?: string
          landed_cost?: number
          location_id?: string
          purchase_id?: string
          qty_base?: number
          unit_price?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_items_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_items_farm_id_item_id_fkey"
            columns: ["farm_id", "item_id"]
            isOneToOne: false
            referencedRelation: "master_items"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "purchase_items_farm_id_location_id_fkey"
            columns: ["farm_id", "location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "purchase_items_farm_id_purchase_id_fkey"
            columns: ["farm_id", "purchase_id"]
            isOneToOne: false
            referencedRelation: "purchase_orders"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      purchase_orders: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          due_date: string | null
          event_date: string
          farm_id: string
          id: string
          status: string
          supplier_id: string
          total: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          event_date: string
          farm_id: string
          id?: string
          status?: string
          supplier_id: string
          total: number
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          due_date?: string | null
          event_date?: string
          farm_id?: string
          id?: string
          status?: string
          supplier_id?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "purchase_orders_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "purchase_orders_farm_id_supplier_id_fkey"
            columns: ["farm_id", "supplier_id"]
            isOneToOne: false
            referencedRelation: "master_suppliers"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      sales_items: {
        Row: {
          cogs: number
          created_at: string
          created_by: string | null
          discount: number
          farm_id: string
          harvest_lot_id: string
          id: string
          price_kg: number
          qty_kg: number
          sale_id: string
        }
        ComputedFields: never
        Insert: {
          cogs: number
          created_at?: string
          created_by?: string | null
          discount?: number
          farm_id: string
          harvest_lot_id: string
          id?: string
          price_kg: number
          qty_kg: number
          sale_id: string
        }
        Update: {
          cogs?: number
          created_at?: string
          created_by?: string | null
          discount?: number
          farm_id?: string
          harvest_lot_id?: string
          id?: string
          price_kg?: number
          qty_kg?: number
          sale_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "sales_items_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sales_items_farm_id_harvest_lot_id_fkey"
            columns: ["farm_id", "harvest_lot_id"]
            isOneToOne: false
            referencedRelation: "harvest_lots"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "sales_items_farm_id_sale_id_fkey"
            columns: ["farm_id", "sale_id"]
            isOneToOne: false
            referencedRelation: "sales_orders"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      sales_orders: {
        Row: {
          code: string
          created_at: string
          created_by: string | null
          customer_id: string
          due_date: string | null
          event_date: string
          farm_id: string
          id: string
          status: string
          total: number
        }
        ComputedFields: never
        Insert: {
          code: string
          created_at?: string
          created_by?: string | null
          customer_id: string
          due_date?: string | null
          event_date: string
          farm_id: string
          id?: string
          status?: string
          total: number
        }
        Update: {
          code?: string
          created_at?: string
          created_by?: string | null
          customer_id?: string
          due_date?: string | null
          event_date?: string
          farm_id?: string
          id?: string
          status?: string
          total?: number
        }
        Relationships: [
          {
            foreignKeyName: "sales_orders_farm_id_customer_id_fkey"
            columns: ["farm_id", "customer_id"]
            isOneToOne: false
            referencedRelation: "master_customers"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "sales_orders_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      sensor_assignments: {
        Row: {
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          pond_id: string
          sensor_id: string
          valid_from: string
          valid_to: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          pond_id: string
          sensor_id: string
          valid_from: string
          valid_to?: string | null
        }
        Update: {
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          pond_id?: string
          sensor_id?: string
          valid_from?: string
          valid_to?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sensor_assignments_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sensor_assignments_farm_id_pond_id_fkey"
            columns: ["farm_id", "pond_id"]
            isOneToOne: false
            referencedRelation: "ponds"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "sensor_assignments_farm_id_sensor_id_fkey"
            columns: ["farm_id", "sensor_id"]
            isOneToOne: false
            referencedRelation: "sensors"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      sensor_calibrations: {
        Row: {
          calibrated_at: string
          coefficients: NonNullable<Json>
          created_at: string
          created_by: string | null
          farm_id: string
          id: string
          reference_data: NonNullable<Json>
          sensor_id: string
          valid: boolean
          version: number
        }
        ComputedFields: never
        Insert: {
          calibrated_at: string
          coefficients: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          farm_id: string
          id?: string
          reference_data: NonNullable<Json>
          sensor_id: string
          valid?: boolean
          version: number
        }
        Update: {
          calibrated_at?: string
          coefficients?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          farm_id?: string
          id?: string
          reference_data?: NonNullable<Json>
          sensor_id?: string
          valid?: boolean
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "sensor_calibrations_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sensor_calibrations_farm_id_sensor_id_fkey"
            columns: ["farm_id", "sensor_id"]
            isOneToOne: false
            referencedRelation: "sensors"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      sensor_readings: {
        Row: {
          bucket_at: string
          calibration_versions: NonNullable<Json>
          created_at: string
          created_by: string | null
          device_id: string
          farm_id: string
          flags: NonNullable<Json>
          id: string
          measured_at: string
          parameter_status: NonNullable<Json>
          ph: number | null
          pond_id: string
          received_at: string
          sensor_ids: NonNullable<Json>
          tds: number | null
          temperature: number | null
        }
        ComputedFields: never
        Insert: {
          bucket_at: string
          calibration_versions?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          device_id: string
          farm_id: string
          flags?: NonNullable<Json>
          id?: string
          measured_at: string
          parameter_status: NonNullable<Json>
          ph?: number | null
          pond_id: string
          received_at?: string
          sensor_ids: NonNullable<Json>
          tds?: number | null
          temperature?: number | null
        }
        Update: {
          bucket_at?: string
          calibration_versions?: NonNullable<Json>
          created_at?: string
          created_by?: string | null
          device_id?: string
          farm_id?: string
          flags?: NonNullable<Json>
          id?: string
          measured_at?: string
          parameter_status?: NonNullable<Json>
          ph?: number | null
          pond_id?: string
          received_at?: string
          sensor_ids?: NonNullable<Json>
          tds?: number | null
          temperature?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "sensor_readings_farm_id_device_id_fkey"
            columns: ["farm_id", "device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "sensor_readings_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sensor_readings_farm_id_pond_id_fkey"
            columns: ["farm_id", "pond_id"]
            isOneToOne: false
            referencedRelation: "ponds"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      sensor_thresholds: {
        Row: {
          baseline: number | null
          confirm_seconds: number
          created_at: string
          created_by: string | null
          effective_from: string
          farm_id: string
          hysteresis: number
          id: string
          parameter: string
          pond_id: string
          ranges: NonNullable<Json>
          version: number
        }
        ComputedFields: never
        Insert: {
          baseline?: number | null
          confirm_seconds?: number
          created_at?: string
          created_by?: string | null
          effective_from: string
          farm_id: string
          hysteresis?: number
          id?: string
          parameter: string
          pond_id: string
          ranges: NonNullable<Json>
          version: number
        }
        Update: {
          baseline?: number | null
          confirm_seconds?: number
          created_at?: string
          created_by?: string | null
          effective_from?: string
          farm_id?: string
          hysteresis?: number
          id?: string
          parameter?: string
          pond_id?: string
          ranges?: NonNullable<Json>
          version?: number
        }
        Relationships: [
          {
            foreignKeyName: "sensor_thresholds_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sensor_thresholds_farm_id_pond_id_fkey"
            columns: ["farm_id", "pond_id"]
            isOneToOne: false
            referencedRelation: "ponds"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      sensors: {
        Row: {
          active: boolean
          created_at: string
          created_by: string | null
          device_id: string
          farm_id: string
          hardware_address: string
          id: string
          kind: string
          serial: string | null
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          device_id: string
          farm_id: string
          hardware_address: string
          id?: string
          kind: string
          serial?: string | null
        }
        Update: {
          active?: boolean
          created_at?: string
          created_by?: string | null
          device_id?: string
          farm_id?: string
          hardware_address?: string
          id?: string
          kind?: string
          serial?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "sensors_farm_id_device_id_fkey"
            columns: ["farm_id", "device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "sensors_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      stocking_logs: {
        Row: {
          cost: number
          count: number
          created_at: string
          created_by: string | null
          cycle_pond_id: string
          event_at: string
          farm_id: string
          id: string
          status: string
          supplier_id: string | null
          total_biomass_kg: number
        }
        ComputedFields: never
        Insert: {
          cost: number
          count: number
          created_at?: string
          created_by?: string | null
          cycle_pond_id: string
          event_at: string
          farm_id: string
          id?: string
          status?: string
          supplier_id?: string | null
          total_biomass_kg: number
        }
        Update: {
          cost?: number
          count?: number
          created_at?: string
          created_by?: string | null
          cycle_pond_id?: string
          event_at?: string
          farm_id?: string
          id?: string
          status?: string
          supplier_id?: string | null
          total_biomass_kg?: number
        }
        Relationships: [
          {
            foreignKeyName: "stocking_logs_farm_id_cycle_pond_id_fkey"
            columns: ["farm_id", "cycle_pond_id"]
            isOneToOne: false
            referencedRelation: "cycle_ponds"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "stocking_logs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "stocking_logs_farm_id_supplier_id_fkey"
            columns: ["farm_id", "supplier_id"]
            isOneToOne: false
            referencedRelation: "master_suppliers"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
      telemetry_batches: {
        Row: {
          batch_id: string
          created_at: string
          created_by: string | null
          device_id: string
          farm_id: string
          id: string
          payload_hash: string
          received_at: string
        }
        ComputedFields: never
        Insert: {
          batch_id: string
          created_at?: string
          created_by?: string | null
          device_id: string
          farm_id: string
          id?: string
          payload_hash: string
          received_at?: string
        }
        Update: {
          batch_id?: string
          created_at?: string
          created_by?: string | null
          device_id?: string
          farm_id?: string
          id?: string
          payload_hash?: string
          received_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "telemetry_batches_farm_id_device_id_fkey"
            columns: ["farm_id", "device_id"]
            isOneToOne: false
            referencedRelation: "devices"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "telemetry_batches_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
        ]
      }
      treatment_logs: {
        Row: {
          created_at: string
          created_by: string | null
          cycle_pond_id: string
          event_at: string
          farm_id: string
          id: string
          item_id: string
          location_id: string
          qty: number
          unit_cost: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          cycle_pond_id: string
          event_at: string
          farm_id: string
          id?: string
          item_id: string
          location_id: string
          qty: number
          unit_cost: number
        }
        Update: {
          created_at?: string
          created_by?: string | null
          cycle_pond_id?: string
          event_at?: string
          farm_id?: string
          id?: string
          item_id?: string
          location_id?: string
          qty?: number
          unit_cost?: number
        }
        Relationships: [
          {
            foreignKeyName: "treatment_logs_farm_id_cycle_pond_id_fkey"
            columns: ["farm_id", "cycle_pond_id"]
            isOneToOne: false
            referencedRelation: "cycle_ponds"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "treatment_logs_farm_id_fkey"
            columns: ["farm_id"]
            isOneToOne: false
            referencedRelation: "farms"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "treatment_logs_farm_id_item_id_fkey"
            columns: ["farm_id", "item_id"]
            isOneToOne: false
            referencedRelation: "master_items"
            referencedColumns: ["farm_id", "id"]
          },
          {
            foreignKeyName: "treatment_logs_farm_id_location_id_fkey"
            columns: ["farm_id", "location_id"]
            isOneToOne: false
            referencedRelation: "inventory_locations"
            referencedColumns: ["farm_id", "id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      ingest_iot_telemetry: {
        Args: { p_device_token: string; p_payload: Json }
        Returns: Json
      }
      list_feed_catalog: {
        Args: { p_farm: string }
        Returns: {
          item_id: string
          name: string
          pack_factor: number
          sku: string
          unit_code: string
        }[]
      }
      post_feeding: {
        Args: {
          p_cycle_pond: string
          p_event_at: string
          p_farm: string
          p_item: string
          p_key: string
          p_location: string
          p_qty: number
          p_response?: string
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const

