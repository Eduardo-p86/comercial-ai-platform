type SerperGuardState = {
  exhaustedUntil: number
  lastReason: string
  lastKey: string
}

const g = globalThis as unknown as { __seekerSerperGuard?: SerperGuardState }
if (!g.__seekerSerperGuard) {
  g.__seekerSerperGuard = { exhaustedUntil: 0, lastReason: '', lastKey: '' }
}

export function isSerperAvailable(apiKey?: string): boolean {
  if (!apiKey) return false
  if (g.__seekerSerperGuard!.lastKey && g.__seekerSerperGuard!.lastKey !== apiKey) {
    g.__seekerSerperGuard!.exhaustedUntil = 0
    g.__seekerSerperGuard!.lastReason = ''
  }
  g.__seekerSerperGuard!.lastKey = apiKey
  return Date.now() >= g.__seekerSerperGuard!.exhaustedUntil
}

export function getSerperExhaustedReason(): string | null {
  if (Date.now() < g.__seekerSerperGuard!.exhaustedUntil) {
    return g.__seekerSerperGuard!.lastReason || 'Créditos do Serper esgotados.'
  }
  return null
}

export function inspectSerperErrorResponse(status: number, bodyText: string) {
  if (status === 400 || status === 401 || status === 402 || status === 403 || status === 429) {
    if (/not enough credits|credit|quota|unauthorized|limit/i.test(bodyText) || status === 402) {
      g.__seekerSerperGuard!.exhaustedUntil = Date.now() + 3 * 60 * 1000
      g.__seekerSerperGuard!.lastReason = 'Créditos da SERPER_API_KEY esgotados — usando Google Places expandido automaticamente.'
    }
  }
}
