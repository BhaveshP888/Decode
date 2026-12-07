import { NextResponse } from "next/server";
import {
  generateStructuredWithFallback,
  isQuotaOrRateLimitError,
  isRetryableModelAvailabilityError,
  isTimeoutError,
} from "@/lib/ai";
import { prisma } from "@/lib/db";
import { createClient } from "@/lib/supabase/server";
import { WeeklyPlanSchema } from "@/lib/schemas";
import { weeklyPlanCache } from "@/lib/cache";
import {
  RATE_LIMIT_POLICIES,
  apiRateLimiter,
  buildRateLimitHeaders,
} from "@/lib/rate-limit";

export const maxDuration = 60;

export async function GET() {
  try {
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const cacheKey = `weekly-plan:${user.id}`;
    const cachedPlan = weeklyPlanCache.get(cacheKey);
    if (cachedPlan !== undefined) {
      return NextResponse.json(cachedPlan, {
        headers: { "X-Cache": "HIT" },
      });
    }

    const rateLimit = apiRateLimiter.check(
      `weekly-plan:${user.id}`,
      RATE_LIMIT_POLICIES.weeklyPlan
    );
    if (!rateLimit.allowed) {
      return NextResponse.json(
        { error: "Weekly plan generation limit reached. Please try again later." },
        { status: 429, headers: buildRateLimitHeaders(rateLimit) }
      );
    }

    // Fetch user's exposures
    const exposures = await prisma.exposureTracking.findMany({
      where: { userId: user.id },
      include: {
        ingredient: true
      },
      orderBy: { exposureCount: 'desc' },
      take: 20 // Top 20 exposures
    });

    if (exposures.length === 0) {
      return NextResponse.json({ error: "Not enough data to generate a plan" }, { status: 400 });
    }

    // Format data for AI
    const exposureData = exposures.map(exp => ({
      name: exp.ingredient.name,
      riskLevel: exp.ingredient.riskLevel,
      count: exp.exposureCount,
      counterNutrients: exp.ingredient.counterNutrients,
    }));

    const prompt = `Based on the following ingredient exposure profile for a user over the past week, generate a counter-plan to mitigate the negative effects.
Focus on adding specific foods, nutrients, and simple swaps to their diet.
IMPORTANT: If you see pharmaceutical ingredients or medicines, DO NOT suggest medical advice. Stick to general wellness and nutritional counters for food additives.

Exposure Data: ${JSON.stringify(exposureData)}

Provide:
- weekOf: label for the current week (e.g. "Week of Oct 12")
- topConcerns: key recurring additive or ingredient concerns
- nutrientsToIncrease: list of nutrients with reasons and foodSources
- simpleSwaps: list of avoid / replaceWith practical swaps
- message: concise encouraging weekly summary`;

    const { output: rawData } = await generateStructuredWithFallback({
      schema: WeeklyPlanSchema,
      prompt,
      maxOutputTokens: 4500,
    });

    const validation = WeeklyPlanSchema.safeParse(rawData);

    if (!validation.success) {
      console.error("Weekly plan schema validation failed:", validation.error.format());
      return NextResponse.json({ error: "Failed to generate valid plan format" }, { status: 502 });
    }

    weeklyPlanCache.set(cacheKey, validation.data);

    return NextResponse.json(validation.data, {
      headers: { "X-Cache": "MISS" },
    });
  } catch (error: unknown) {
    console.error("Error generating weekly plan:", error);

    if (isQuotaOrRateLimitError(error)) {
      return NextResponse.json(
        { error: "AI quota exceeded. Please wait a moment and try again." },
        { status: 429 }
      );
    }

    if (isRetryableModelAvailabilityError(error) || isTimeoutError(error)) {
      return NextResponse.json(
        { error: "AI planning models are temporarily overloaded or timed out. Please retry in a few seconds." },
        { status: 503 }
      );
    }

    return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
  }
}
