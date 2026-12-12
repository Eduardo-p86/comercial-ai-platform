import { NextResponse } from 'next/server'
import { popularCities } from '@/lib/services'

let cachedCities: string[] | null = null
let cachedAt = 0
const TTL_MS = 24 * 60 * 60 * 1000

export async function GET() {
  if (cachedCities && Date.now() - cachedAt < TTL_MS) {
    return NextResponse.json(cachedCities)
  }

  try {
    const res = await fetch('https://servicodados.ibge.gov.br/api/v1/localidades/municipios?orderBy=nome', {
      signal: AbortSignal.timeout(8000),
    })
    if (res.ok) {
      const rows = (await res.json()) as Array<{
        nome?: string
        microrregiao?: { mesorregiao?: { UF?: { sigla?: string } } }
        'regiao-imediata'?: { 'regiao-intermediaria'?: { UF?: { sigla?: string } } }
      }>
      if (Array.isArray(rows) && rows.length > 0) {
        const seen = new Set(popularCities)
        const formatted = rows
          .map(m => {
            const uf = m.microrregiao?.mesorregiao?.UF?.sigla || m['regiao-imediata']?.['regiao-intermediaria']?.UF?.sigla
            return m.nome && uf ? `${m.nome}, ${uf}` : null
          })
          .filter((v): v is string => Boolean(v && !seen.has(v)))
        cachedCities = [...popularCities, ...formatted]
        cachedAt = Date.now()
        return NextResponse.json(cachedCities)
      }
    }
  } catch {
    // Fall back to built-in popular cities list
  }

  return NextResponse.json(popularCities)
}
