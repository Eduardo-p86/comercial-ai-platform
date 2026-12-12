import { NextRequest, NextResponse } from 'next/server'
import {
  AiGenerateParams,
  generateAiMessageOrStrategy,
  generateAiSite,
  generateAiSupportOrPost,
} from '@/lib/ai-generator'

export const runtime = 'nodejs'

export async function POST(req: NextRequest) {
  const body = (await req.json()) as AiGenerateParams

  if (body.type === 'support_image' || body.type === 'post') {
    return NextResponse.json(await generateAiSupportOrPost(body))
  }

  if (body.type === 'site') {
    return NextResponse.json(await generateAiSite(body))
  }

  return NextResponse.json(await generateAiMessageOrStrategy(body))
}
