import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCachedUserProfile } from '@/lib/data/user-profile'
import Dashboard from '@/components/dashboard'
import type { HouseholdProfileMember } from '@/components/household-status-bar'

/**
 * Root page: gate-keeps the dashboard behind auth and hydrates cached household profile
 * on the server so initial render needs zero client-side profile round trips.
 */
export default async function RootPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/landing')
  }

  let initialHouseholdMembers: HouseholdProfileMember[] | undefined
  try {
    const profile = await getCachedUserProfile(user.id)
    if (profile) {
      initialHouseholdMembers = [
        {
          id: 'self',
          name: 'Self',
          role: 'Self',
          allergens: profile.allergens ?? [],
          dietaryRegimes: profile.dietaryRegimes ?? [],
          healthConditions: profile.healthConditions ?? [],
        },
        ...(profile.householdMembers ?? []).map((member) => ({
          id: member.id,
          name: member.name,
          allergens: member.allergens ?? [],
          dietaryRegimes: member.dietaryRegimes ?? [],
          healthConditions: member.healthConditions ?? [],
        })),
      ]
    }
  } catch {
    // Non-fatal: client falls back gracefully if profile lookup fails
  }

  return <Dashboard initialHouseholdMembers={initialHouseholdMembers} />
}
