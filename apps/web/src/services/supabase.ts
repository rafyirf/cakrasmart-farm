import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
const supabasePublicKey = (
  (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined) ||
  (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)
)?.trim()

export const appEnv = (import.meta.env.VITE_APP_ENV as string | undefined) ?? 'development'

export const isSupabaseConfigured = Boolean(
  supabaseUrl && supabasePublicKey && supabaseUrl.startsWith('https://'),
)

export const isSimulatorEnabled = appEnv !== 'production'

let clientInstance: SupabaseClient | null = null

export function getSupabaseClient(): SupabaseClient {
  if (!isSupabaseConfigured || !supabaseUrl || !supabasePublicKey) {
    throw new Error(
      'Konfigurasi Supabase belum lengkap. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY di apps/web/.env.local.',
    )
  }

  if (!clientInstance) {
    clientInstance = createClient(supabaseUrl, supabasePublicKey, {
      auth: {
        flowType: 'pkce',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  }

  return clientInstance
}
