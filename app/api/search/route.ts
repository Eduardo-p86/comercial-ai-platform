import { NextRequest, NextResponse } from 'next/server'
import { executeSearch } from '@/lib/search-engine'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  let body: {
    service?: string
    niche?: string
    city?: string
    refine?: string
    stream?: boolean
    pages?: number
    onlyWithoutSite?: boolean
    deepVerify?: boolean
    includeOsm?: boolean
  }
  try {
    body = await req.json()
  } catch {
    return NextResponse.json({ error: 'Não foi possível ler os dados da busca.' }, { status: 400 })
  }

  const niche = body.niche?.trim()
  const city = body.city?.trim()
  const refine = body.refine?.trim()
  if (!niche || !city) {
    return NextResponse.json({ error: 'Nicho e cidade são obrigatórios.' }, { status: 400 })
  }

  const searchParams = {
    service: body.service || '',
    niche,
    city,
    refine,
    pages: body.pages,
    onlyWithoutSite: body.onlyWithoutSite,
    deepVerify: body.deepVerify,
    includeOsm: body.includeOsm,
  }

  const wantsStream = Boolean(body.stream) || req.headers.get('accept')?.includes('text/event-stream')
  if (!wantsStream) {
    try {
      const payload = await executeSearch(searchParams)
      return NextResponse.json(payload)
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Erro na busca.'
      return NextResponse.json({ error: msg }, { status: 502 })
    }
  }

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`))
      }
      try {
        const payload = await executeSearch(
          searchParams,
          ev => send('log', ev),
          partial => send('partial', { results: partial, onlyWithoutSite: Boolean(searchParams.onlyWithoutSite ?? (searchParams.service === 'sites')) })
        )
        const sec = (payload.durationMs / 1000).toFixed(1)
        send('log', {
          step: 'done',
          message: `Concluído em ${sec}s — ${payload.results.length} estabelecimentos${payload.onlyWithoutSite ? ' sem site' : ''} (${payload.totalAnalyzed} analisados).`,
          progress: 100,
        })
        send('done', payload)
      } catch (error) {
        send('error', { error: error instanceof Error ? error.message : 'Erro inesperado na busca.' })
      } finally {
        controller.close()
      }
    },
  })

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
    },
  })
}
