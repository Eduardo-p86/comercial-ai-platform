import { getSiteBySlug } from '@/lib/db'

export const runtime = 'nodejs'

export async function GET(
  _req: Request,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug } = await context.params
  const site = getSiteBySlug(slug)
  if (!site) {
    return new Response('Site não encontrado.', { status: 404 })
  }
  if (!site.html && site.publishedUrl) {
    return Response.redirect(site.publishedUrl, 307)
  }
  if (!site.html) {
    return new Response('Cópia local removida após publicação.', { status: 404 })
  }

  return new Response(site.html, {
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  })
}
