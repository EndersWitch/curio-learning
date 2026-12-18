'use client'

import { createContext, useContext, useEffect, useState, ReactNode } from 'react'
import { sb } from '@/lib/supabase'
import { addressName, type AddressAs, type Honorific, type Role } from '@/lib/address'

export interface CurioUser {
  id: string
  email: string
  fullName: string
  /** How curio greets them: "Mom", "Mrs Naidoo", "Teacher Sipho", "Thandi" */
  addressName: string
  role: Role | null
  firstName: string | null
  surname: string | null
  honorific: Honorific | null
  addressAs: AddressAs | null
  grade: string | null
  /** curio Premium access */
  isPremium: boolean
  /** Millie access (Millie or Both plan) */
  milliePremium: boolean
  /** Paystack plan code of the current paid plan */
  planCode: string | null
  isFounder: boolean
  totalXp: number
  streakDays: number
  streakLastDate: string | null
  /** profiles.subscription_status, e.g. 'active', 'payment_failed', 'cancelled' */
  subscriptionStatus: string | null
  /** End of the period they last paid for */
  subscriptionExpiresAt: string | null
}

interface AuthState {
  user: CurioUser | null
  loading: boolean
  refreshUser: () => Promise<void>
}

const AuthContext = createContext<AuthState>({ user: null, loading: true, refreshUser: async () => {} })

export function useAuth() {
  return useContext(AuthContext)
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<AuthState, 'refreshUser'>>({ user: null, loading: true })

  async function loadUser(session: any) {
    if (!session?.user) {
      setState({ user: null, loading: false })
      return
    }

    const userId = session.user.id
    const email = session.user.email ?? ''

    // Always fetch fresh from DB — no stale data, nothing cached locally
    const { data: profile } = await sb
      .from('profiles')
      .select('is_premium, millie_premium, plan_code, is_founder, full_name, role, first_name, surname, honorific, address_as, grade, xp_total, streak_days, streak_last_date, subscription_status, subscription_expires_at')
      .eq('id', userId)
      .single()

    // Name priority: profiles.full_name → user_metadata.full_name → email prefix
    const metaName = session.user.user_metadata?.full_name ?? ''
    const fullName =
      (profile?.full_name && profile.full_name.trim()) ||
      (metaName && metaName.trim()) ||
      email.split('@')[0]

    setState({
      loading: false,
      user: {
        id: userId,
        email,
        fullName,
        addressName: addressName({ ...profile, full_name: fullName }) || fullName.split(' ')[0],
        role: (profile?.role as Role) ?? null,
        firstName: profile?.first_name ?? null,
        surname: profile?.surname ?? null,
        honorific: (profile?.honorific as Honorific) ?? null,
        addressAs: (profile?.address_as as AddressAs) ?? null,
        grade: profile?.grade ?? null,
        isPremium: profile?.is_premium === true,
        milliePremium: profile?.millie_premium === true,
        planCode: profile?.plan_code ?? null,
        isFounder: profile?.is_founder === true,
        totalXp: profile?.xp_total ?? 0,
        streakDays: profile?.streak_days ?? 0,
        streakLastDate: profile?.streak_last_date ?? null,
        subscriptionStatus: profile?.subscription_status ?? null,
        subscriptionExpiresAt: profile?.subscription_expires_at ?? null,
      },
    })
  }

  async function refreshUser() {
    const { data: { session } } = await sb.auth.getSession()
    await loadUser(session)
  }

  useEffect(() => {
    sb.auth.getSession().then(({ data: { session } }) => loadUser(session))

    const { data: { subscription } } = sb.auth.onAuthStateChange((_event, session) => {
      loadUser(session)
    })

    return () => subscription.unsubscribe()
  }, [])

  return <AuthContext.Provider value={{ ...state, refreshUser }}>{children}</AuthContext.Provider>
}
