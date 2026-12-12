export interface SiteReview {
  rating: number
  date: string
  text: string
  authorName: string
  authorAvatar?: string
}

export interface SiteEnrichmentResult {
  reviews: SiteReview[]
  mapsPhotos: string[]
}

export function extractCidFromMapsUrl(mapsUrl?: string): string | undefined {
  if (!mapsUrl) return undefined
  const m = mapsUrl.match(/[?&]cid=(\d+)/)
  return m ? m[1] : undefined
}

function upgradeMapsPhotoUrl(url: string): string {
  if (!url || !url.includes('googleusercontent.com')) return url
  if (/=[ws]\d+|=k-no/i.test(url)) {
    return url.replace(/=[ws]\d+(-h\d+)?(-k-no)?|=k-no/i, '=w900-h900-k-no')
  }
  return `${url}=w900-h900-k-no`
}

function collectReviewsAndPhotos(
  rawReviews: unknown[],
  heroPhotoUrl: string | undefined,
  reviewsOut: SiteReview[],
  photosOut: string[],
  seenPhotos: Set<string>
) {
  for (const item of rawReviews) {
    const r = item as {
      rating?: number
      date?: string
      snippet?: string
      user?: { name?: string; thumbnail?: string }
      media?: Array<{ type?: string; imageUrl?: string }>
    }

    if (Array.isArray(r.media)) {
      for (const m of r.media) {
        const rawUrl = typeof m?.imageUrl === 'string' ? m.imageUrl.trim() : ''
        if (!rawUrl || (m?.type && m.type !== 'image')) continue
        const cleanUrl = upgradeMapsPhotoUrl(rawUrl)
        if (heroPhotoUrl && cleanUrl === heroPhotoUrl) continue
        if (seenPhotos.has(cleanUrl)) continue
        seenPhotos.add(cleanUrl)
        photosOut.push(cleanUrl)
      }
    }

    const text = String(r.snippet || '').trim()
    const rating = Number(r.rating || 0)
    if (text && text.length >= 18 && rating >= 4 && reviewsOut.length < 6) {
      reviewsOut.push({
        rating,
        date: String(r.date || 'Avaliação no Google'),
        text: text.slice(0, 320),
        authorName: String(r.user?.name || 'Cliente'),
        authorAvatar: typeof r.user?.thumbnail === 'string' ? r.user.thumbnail : undefined,
      })
    }
  }
}

export async function fetchMapsReviewsAndPhotos(
  cidOrMapsUrl: { cid?: string; mapsUrl?: string },
  heroPhotoUrl: string | undefined,
  serperKey?: string
): Promise<SiteEnrichmentResult> {
  if (!serperKey) return { reviews: [], mapsPhotos: [] }
  const cid = cidOrMapsUrl.cid || extractCidFromMapsUrl(cidOrMapsUrl.mapsUrl)
  if (!cid) return { reviews: [], mapsPhotos: [] }

  const reviews: SiteReview[] = []
  const mapsPhotos: string[] = []
  const seenPhotos = new Set<string>()
  if (heroPhotoUrl) seenPhotos.add(heroPhotoUrl)

  try {
    const res1 = await fetch('https://google.serper.dev/reviews', {
      method: 'POST',
      headers: { 'X-API-KEY': serperKey, 'Content-Type': 'application/json' },
      body: JSON.stringify({ cid, gl: 'br', hl: 'pt-br' }),
      signal: AbortSignal.timeout(7000),
    })
    if (!res1.ok) return { reviews, mapsPhotos }
    const data1 = await res1.json()
    if (Array.isArray(data1.reviews)) {
      collectReviewsAndPhotos(data1.reviews, heroPhotoUrl, reviews, mapsPhotos, seenPhotos)
    }

    // Fetch page 2 only when we still need real Maps photos uploaded by visitors
    if (mapsPhotos.length < 4 && typeof data1.nextPageToken === 'string' && data1.nextPageToken) {
      const res2 = await fetch('https://google.serper.dev/reviews', {
        method: 'POST',
        headers: { 'X-API-KEY': serperKey, 'Content-Type': 'application/json' },
        body: JSON.stringify({ cid, gl: 'br', hl: 'pt-br', nextPageToken: data1.nextPageToken }),
        signal: AbortSignal.timeout(6000),
      }).catch(() => null)
      if (res2?.ok) {
        const data2 = await res2.json().catch(() => ({}))
        if (Array.isArray(data2.reviews)) {
          collectReviewsAndPhotos(data2.reviews, heroPhotoUrl, reviews, mapsPhotos, seenPhotos)
        }
      }
    }

    return { reviews, mapsPhotos: mapsPhotos.slice(0, 8) }
  } catch {
    return { reviews, mapsPhotos }
  }
}
