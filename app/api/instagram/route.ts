import { NextRequest, NextResponse } from 'next/server'
import { extractInstagramFromWebsite, lookupInstagramViaSerper } from '@/lib/instagram-lookup'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}))
  const name = typeof body.name === 'string' ? body.name.trim() : ''
  const city = typeof body.city === 'string' ? body.city.trim() : ''
  const website = typeof body.website === 'string' ? body.website.trim() : ''

  if (!name) {
    return NextResponse.json({ error: 'Nome do estabelecimento é obrigatório.' }, { status: 400 })
  }

  if (website) {
    const fromSite = await extractInstagramFromWebsite(website)
    if (fromSite) {
      return NextResponse.json({ instagramUrl: fromSite, checked: true, source: 'website' })
    }
  }

  const serperKey = process.env.SERPER_API_KEY
  if (!serperKey) {
    return NextResponse.json({ error: 'SERPER_API_KEY não configurada.' }, { status: 503 })
  }

  const found = await lookupInstagramViaSerper(name, city, serperKey)
  return NextResponse.json({
    instagramUrl: found.instagramUrl || null,
    instagramFollowers: found.instagramFollowers || null,
    checked: true,
    source: 'serper',
  })
}
