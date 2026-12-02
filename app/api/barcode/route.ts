import { NextRequest, NextResponse } from 'next/server'
import { barcodeCache } from '@/lib/cache'
import {
  RATE_LIMIT_POLICIES,
  apiRateLimiter,
  buildRateLimitHeaders,
} from '@/lib/rate-limit'

interface OpenFoodFactsResponse {
  status: number
  product?: {
    product_name?: string
    product_name_en?: string
    ingredients_text?: string
    ingredients_text_en?: string
    image_url?: string
    brands?: string
    categories?: string
  }
}

interface BarcodeLookupPayload {
  found: boolean
  barcode: string
  productName?: string
  ingredientsText?: string
  imageUrl?: string | null
  brands?: string | null
  hasIngredients?: boolean
  message?: string
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const barcode = searchParams.get('code')?.trim()

  if (!barcode || !/^\d{4,20}$/.test(barcode)) {
    return NextResponse.json(
      { error: 'Valid numeric barcode between 4 and 20 digits is required.' },
      { status: 400 },
    )
  }

  const clientIp =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() || 'anonymous'
  const rateLimit = apiRateLimiter.check(`barcode:${clientIp}`, RATE_LIMIT_POLICIES.barcode)
  if (!rateLimit.allowed) {
    return NextResponse.json(
      { error: 'Too many barcode lookups. Please wait a moment and try again.' },
      { status: 429, headers: buildRateLimitHeaders(rateLimit) },
    )
  }

  const cacheKey = `barcode:${barcode}`
  const cached = barcodeCache.get(cacheKey) as BarcodeLookupPayload | undefined
  if (cached) {
    return NextResponse.json(cached, {
      headers: {
        'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
        'X-Cache': 'HIT',
      },
    })
  }

  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 6000)

    const res = await fetch(
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json`,
      {
        headers: {
          'User-Agent': 'Decode - IngredientAnalyzer/1.0 (https://decode-dusky.vercel.app)',
        },
        signal: controller.signal,
        next: { revalidate: 3600 },
      },
    )

    clearTimeout(timeoutId)

    if (!res.ok) {
      return NextResponse.json({
        found: false,
        barcode,
        message: 'Product not found in OpenFoodFacts database.',
      })
    }

    const data = (await res.json()) as OpenFoodFactsResponse

    if (data.status === 1 && data.product) {
      const productName =
        data.product.product_name ||
        data.product.product_name_en ||
        data.product.brands ||
        `Product #${barcode}`
      const ingredientsText =
        data.product.ingredients_text || data.product.ingredients_text_en || ''

      const payload: BarcodeLookupPayload = {
        found: true,
        barcode,
        productName,
        ingredientsText,
        imageUrl: data.product.image_url ?? null,
        brands: data.product.brands ?? null,
        hasIngredients: Boolean(ingredientsText.trim()),
      }
      barcodeCache.set(cacheKey, payload)

      return NextResponse.json(payload, {
        headers: {
          'Cache-Control': 'public, max-age=3600, stale-while-revalidate=86400',
          'X-Cache': 'MISS',
        },
      })
    }

    const notFoundPayload: BarcodeLookupPayload = {
      found: false,
      barcode,
      message: 'Product barcode was not recognized. Please snap or upload a photo of the label.',
    }
    barcodeCache.set(cacheKey, notFoundPayload, 5 * 60_000)

    return NextResponse.json(notFoundPayload)
  } catch {
    return NextResponse.json(
      {
        found: false,
        barcode,
        message: 'Unable to reach barcode catalog. Please snap a photo of the label.',
      },
      { status: 200 },
    )
  }
}
