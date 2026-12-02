import { revalidateTag, unstable_cache } from 'next/cache';
import { prisma } from '@/lib/db';
import { invalidateUserProfileCaches, profileCache } from '@/lib/cache';

export interface CachedHouseholdMember {
  id: string;
  name: string;
  allergens: string[];
  dietaryRegimes: string[];
  healthConditions: string[];
}

export interface CachedUserProfile {
  id: string;
  userId: string;
  allergens: string[];
  dietaryRegimes: string[];
  healthConditions: string[];
  householdMembers: CachedHouseholdMember[];
}

async function fetchUserProfileFromDb(userId: string): Promise<CachedUserProfile | null> {
  return await prisma.userProfile.findUnique({
    where: { userId },
    include: { householdMembers: true },
  });
}

/**
 * Fetches a user's health & household profile using a layered L1 (in-memory TTL) +
 * L2 (Next.js Data Cache) strategy to avoid redundant DB round-trips across SSR and API routes.
 */
export async function getCachedUserProfile(userId: string): Promise<CachedUserProfile | null> {
  const cacheKey = `profile:${userId}`;
  const memoryHit = profileCache.get(cacheKey) as CachedUserProfile | null | undefined;
  if (memoryHit !== undefined) {
    return memoryHit;
  }

  let profile: CachedUserProfile | null = null;
  try {
    const getNextCached = unstable_cache(
      async () => fetchUserProfileFromDb(userId),
      [`user-profile`, userId],
      {
        tags: [`profile:${userId}`],
        revalidate: 300,
      }
    );
    profile = await getNextCached();
  } catch {
    // Fallback cleanly outside Next.js request context (e.g., unit tests or CLI scripts)
    profile = await fetchUserProfileFromDb(userId);
  }

  profileCache.set(cacheKey, profile);
  return profile;
}

export function revalidateUserProfileData(userId: string): void {
  invalidateUserProfileCaches(userId);
  try {
    revalidateTag(`profile:${userId}`, 'max');
  } catch {
    // Safe no-op outside Next.js server runtime
  }
}
