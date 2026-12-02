import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getCachedUserProfile } from '@/lib/data/user-profile'
import Dashboard, { type DashboardUserProfile } from '@/components/dashboard'

/**
 * Root page: gate-keeps the dashboard behind auth and hydrates cached user profile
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

  let initialProfile: DashboardUserProfile | undefined
  try {
    const profile = await getCachedUserProfile(user.id)
    if (profile) {
      initialProfile = {
        allergens: profile.allergens ?? [],
        dietaryRegimes: profile.dietaryRegimes ?? [],
        healthConditions: profile.healthConditions ?? [],
      }
    }
  } catch {
    // Non-fatal: client falls back gracefully if profile lookup fails
  }

  return <Dashboard initialProfile={initialProfile} />
}
