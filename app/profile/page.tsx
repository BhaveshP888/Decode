import { redirect } from 'next/navigation'

import { getCurrentUser } from '@/lib/supabase/server'
import { getCachedUserProfile } from '@/lib/data/user-profile'
import ProfileClient, { type ProfileRecord } from '@/components/profile-client'

/**
 * Server-hydrated Health Profile settings page so initial render skips
 * client-side /api/profile fetch round-trips.
 */
export default async function ProfileSettingsPage() {
  const user = await getCurrentUser()
  if (!user) {
    redirect('/login')
  }

  let initialProfile: ProfileRecord | null = null
  try {
    const profile = await getCachedUserProfile(user.id)
    if (profile) {
      initialProfile = {
        id: profile.id,
        allergens: profile.allergens ?? [],
        dietaryRegimes: profile.dietaryRegimes ?? [],
        healthConditions: profile.healthConditions ?? [],
      }
    }
  } catch {
    // Non-fatal fallback: keep empty profile when DB read fails
  }

  return <ProfileClient initialProfile={initialProfile} />
}
