import { cache } from 'react'
import { createServerClient } from '@supabase/ssr'
import type { User } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

const DEV_LOCAL_USER: User = {
  id: '00000000-0000-0000-0000-000000000001',
  app_metadata: { provider: 'dev', providers: ['dev'] },
  user_metadata: { full_name: 'Local Dev User' },
  aud: 'authenticated',
  created_at: '2026-01-01T00:00:00.000Z',
  email: 'dev@localhost',
}

export function isDevAuthBypassEnabled(): boolean {
  return (
    process.env.NODE_ENV === 'development' &&
    process.env.DEV_BYPASS_AUTH === 'true' &&
    !process.env.VERCEL
  )
}

export async function createClient() {
  const cookieStore = await cookies()

  const client = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have middleware refreshing
            // user sessions.
          }
        },
      },
    }
  )

  if (isDevAuthBypassEnabled()) {
    const originalGetUser = client.auth.getUser.bind(client.auth)
    client.auth.getUser = async (jwt?: string) => {
      const result = await originalGetUser(jwt)
      if (!result.data.user) {
        return {
          data: { user: DEV_LOCAL_USER },
          error: null,
        }
      }
      return result
    }
  }

  return client
}

/**
 * Deduplicates `supabase.auth.getUser()` calls across nested Server Components
 * within a single request render pass.
 */
export const getCurrentUser = cache(async () => {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user
})
