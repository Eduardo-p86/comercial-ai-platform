import { NextRequest } from 'next/server'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY
  const placeId = req.nextUrl.searchParams.get('placeId') || ''
  if (!apiKey) return new Response('Google Places não configurado.', { status: 503 })
  if (!/^[A-Za-z0-9_-]{10,200}$/.test(placeId)) {
    return new Response('Identificador do estabelecimento inválido.', { status: 400 })
  }

  try {
    // Resolve a fresh photo resource name each time. Google photo names can expire,
    // so persist only the place ID in searches and saved leads.
    const place = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(placeId)}`, {
      headers: {
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': 'photos',
      },
      signal: AbortSignal.timeout(15000),
    })
    if (!place.ok) return new Response('Não foi possível consultar as fotos deste estabelecimento no Google Maps.', { status: 502 })
    const placeData = await place.json()
    const name = placeData.photos?.[0]?.name
    if (!name) return new Response('Este estabelecimento não tem foto disponível no Google Maps.', { status: 404 })

    const resourcePath = name.split('/').map(encodeURIComponent).join('/')
    const photo = await fetch(`https://places.googleapis.com/v1/${resourcePath}/media?maxWidthPx=800&key=${encodeURIComponent(apiKey)}`, {
      signal: AbortSignal.timeout(15000),
      redirect: 'follow',
    })
    if (!photo.ok || !photo.body) return new Response('Não foi possível carregar a foto do Google Maps.', { status: 502 })
    return new Response(photo.body, {
      headers: {
        'Content-Type': photo.headers.get('content-type') || 'image/jpeg',
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    })
  } catch {
    return new Response('Não foi possível carregar a foto.', { status: 502 })
  }
}
