import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { JwtPayload, Session, Subscription, User } from '@supabase/supabase-js'
import { getSupabaseClient, isSupabaseConfigured } from '@/services/supabase'
import { normalizeError } from '@/services/errors'
import type { ProfileRow } from '@/types/database'
import type { AppError } from '@/types/domain'
import { useFarmStore } from './farm'

export const useAuthStore = defineStore('auth', () => {
  const session = ref<Session | null>(null)
  const user = ref<User | null>(null)
  const claims = ref<JwtPayload | null>(null)
  const profile = ref<ProfileRow | null>(null)
  const initialized = ref(false)
  const loading = ref(false)
  const error = ref<AppError | null>(null)
  let authSubscription: Subscription | null = null
  let initPromise: Promise<void> | null = null

  // Verified via getClaims() — never rely on raw getSession().user alone for auth guards.
  // Role/authorization strictly comes from public.farm_members + server-side RLS, never user_metadata.
  const userId = computed(() => claims.value?.sub ?? user.value?.id ?? null)
  const userEmail = computed(
    () => (typeof claims.value?.email === 'string' ? claims.value.email : user.value?.email) ?? null,
  )
  const isAuthenticated = computed(() => Boolean(claims.value?.sub))
  const displayName = computed(
    () => profile.value?.display_name || userEmail.value?.split('@')[0] || 'Pengguna',
  )

  async function loadProfile(uid: string) {
    const supabase = getSupabaseClient()
    const { data, error: err } = await supabase
      .from('profiles')
      .select('user_id, display_name, created_at')
      .eq('user_id', uid)
      .maybeSingle()

    if (!err && data) {
      profile.value = data as ProfileRow
    } else {
      profile.value = null
    }
  }

  async function hydrateUserContext(uid: string) {
    const farmStore = useFarmStore()
    await Promise.all([loadProfile(uid), farmStore.loadMemberships(uid)])
  }

  function clearLocalState() {
    session.value = null
    user.value = null
    claims.value = null
    profile.value = null
    useFarmStore().reset()
  }

  async function verifyClaimsAndSession(): Promise<string | null> {
    const supabase = getSupabaseClient()
    const { data: claimsData, error: claimsErr } = await supabase.auth.getClaims()
    if (claimsErr || !claimsData?.claims?.sub) {
      clearLocalState()
      return null
    }

    claims.value = claimsData.claims
    const { data: sessionData } = await supabase.auth.getSession()
    session.value = sessionData.session ?? null
    user.value = sessionData.session?.user ?? null
    return claimsData.claims.sub
  }

  function registerAuthListener() {
    if (authSubscription) return
    const supabase = getSupabaseClient()
    const { data } = supabase.auth.onAuthStateChange((event, nextSession) => {
      // IMPORTANT: Never await Supabase DB calls directly inside onAuthStateChange
      // to avoid auth-lock deadlocks in supabase-js v2.
      session.value = nextSession
      user.value = nextSession?.user ?? null

      if (event === 'SIGNED_OUT' || !nextSession) {
        clearLocalState()
        return
      }

      if (event === 'SIGNED_IN' || event === 'TOKEN_REFRESHED' || event === 'USER_UPDATED') {
        window.setTimeout(() => {
          void (async () => {
            const uid = await verifyClaimsAndSession()
            if (uid && event !== 'TOKEN_REFRESHED') {
              await hydrateUserContext(uid)
            }
          })()
        }, 0)
      }
    })
    authSubscription = data.subscription
  }

  async function initialize(): Promise<void> {
    if (initialized.value) return
    if (initPromise) return initPromise

    initPromise = (async () => {
      if (!isSupabaseConfigured) {
        initialized.value = true
        return
      }

      loading.value = true
      error.value = null
      try {
        registerAuthListener()
        const uid = await verifyClaimsAndSession()
        if (uid) {
          await hydrateUserContext(uid)
        }
      } catch (err) {
        error.value = normalizeError(err)
        clearLocalState()
      } finally {
        loading.value = false
        initialized.value = true
      }
    })()

    return initPromise
  }

  async function refreshIdentity(): Promise<boolean> {
    if (!isSupabaseConfigured) return false
    try {
      const uid = await verifyClaimsAndSession()
      if (!uid) return false
      await hydrateUserContext(uid)
      return true
    } catch (err) {
      error.value = normalizeError(err)
      return false
    }
  }

  async function signInWithPassword(email: string, password: string): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const supabase = getSupabaseClient()
      const { data, error: err } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      })
      if (err) {
        error.value = normalizeError(err)
        return false
      }

      session.value = data.session
      user.value = data.user
      const uid = await verifyClaimsAndSession()
      if (!uid) {
        error.value = { code: 'AUTH_INVALID_CLAIMS', message: 'Sesi tidak dapat diverifikasi oleh server.' }
        return false
      }
      await hydrateUserContext(uid)
      return true
    } catch (err) {
      error.value = normalizeError(err)
      return false
    } finally {
      loading.value = false
    }
  }

  async function signUpWithEmail(
    email: string,
    password: string,
    displayNameInput: string,
  ): Promise<{ ok: boolean; needsVerification: boolean }> {
    loading.value = true
    error.value = null
    try {
      const supabase = getSupabaseClient()
      const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined
      const { data, error: err } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: redirectTo,
          data: { display_name: displayNameInput.trim() },
        },
      })
      if (err) {
        error.value = normalizeError(err)
        return { ok: false, needsVerification: false }
      }

      // If email confirmation is required, Supabase returns user with no session
      if (!data.session) {
        return { ok: true, needsVerification: true }
      }

      session.value = data.session
      user.value = data.user
      const uid = await verifyClaimsAndSession()
      if (uid) {
        await hydrateUserContext(uid)
      }
      return { ok: true, needsVerification: false }
    } catch (err) {
      error.value = normalizeError(err)
      return { ok: false, needsVerification: false }
    } finally {
      loading.value = false
    }
  }

  async function resendVerificationEmail(email: string): Promise<boolean> {
    loading.value = true
    error.value = null
    try {
      const supabase = getSupabaseClient()
      const redirectTo = typeof window !== 'undefined' ? `${window.location.origin}/login` : undefined
      const { error: err } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: redirectTo },
      })
      if (err) {
        error.value = normalizeError(err)
        return false
      }
      return true
    } catch (err) {
      error.value = normalizeError(err)
      return false
    } finally {
      loading.value = false
    }
  }

  async function signOut(): Promise<void> {
    if (!isSupabaseConfigured) return
    loading.value = true
    try {
      const supabase = getSupabaseClient()
      await supabase.auth.signOut({ scope: 'local' })
      clearLocalState()
    } catch (err) {
      error.value = normalizeError(err)
    } finally {
      loading.value = false
    }
  }

  function cleanup() {
    authSubscription?.unsubscribe()
    authSubscription = null
  }

  return {
    session,
    user,
    claims,
    profile,
    userId,
    userEmail,
    initialized,
    loading,
    error,
    isAuthenticated,
    displayName,
    initialize,
    refreshIdentity,
    signInWithPassword,
    signUpWithEmail,
    resendVerificationEmail,
    signOut,
    cleanup,
  }
})
