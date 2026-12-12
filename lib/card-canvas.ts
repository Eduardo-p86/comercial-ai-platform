function wrapCanvasText(
  ctx: CanvasRenderingContext2D,
  text: string,
  x: number,
  y: number,
  maxWidth: number,
  lineHeight: number
): number {
  const words = text.split(/\s+/).filter(Boolean)
  let line = ''
  let curY = y
  for (let i = 0; i < words.length; i++) {
    const testLine = line ? `${line} ${words[i]}` : words[i]
    if (ctx.measureText(testLine).width > maxWidth && line) {
      ctx.fillText(line, x, curY)
      line = words[i]
      curY += lineHeight
    } else {
      line = testLine
    }
  }
  if (line) {
    ctx.fillText(line, x, curY)
    curY += lineHeight
  }
  return curY
}

function loadCorsImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise(resolve => {
    const img = new Image()
    if (!src.startsWith('data:')) {
      img.crossOrigin = 'anonymous'
    }
    img.onload = () => resolve(img)
    img.onerror = () => resolve(null)
    img.src = src
  })
}

export async function renderPromoCardPng(params: {
  businessName: string
  category: string
  city: string
  headline: string
  subline: string
  cta: string
  tag?: string
  photoUrl?: string
  aspect?: '1:1' | '4:5'
  phone?: string
}): Promise<string> {
  const width = 1080
  const height = params.aspect === '4:5' ? 1350 : 1080
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')!

  const bgGrad = ctx.createLinearGradient(0, 0, width, height)
  bgGrad.addColorStop(0, '#130c1f')
  bgGrad.addColorStop(0.55, '#1d1130')
  bgGrad.addColorStop(1, '#0b0812')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, width, height)

  if (params.photoUrl) {
    const img = await loadCorsImage(params.photoUrl)
    if (img) {
      const scale = Math.max(width / img.width, height / img.height)
      const dw = img.width * scale
      const dh = img.height * scale
      ctx.save()
      ctx.globalAlpha = 0.28
      ctx.drawImage(img, (width - dw) / 2, (height - dh) / 2, dw, dh)
      ctx.restore()
    }
  }

  // Soft purple glow
  const glow = ctx.createRadialGradient(width * 0.8, height * 0.2, 40, width * 0.8, height * 0.2, 520)
  glow.addColorStop(0, 'rgba(161, 119, 255, 0.32)')
  glow.addColorStop(1, 'rgba(161, 119, 255, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, width, height)

  // Bottom vignette for readable typography
  const vig = ctx.createLinearGradient(0, 0, 0, height)
  vig.addColorStop(0, 'rgba(12, 8, 20, 0.55)')
  vig.addColorStop(0.55, 'rgba(12, 8, 20, 0.72)')
  vig.addColorStop(1, 'rgba(10, 6, 16, 0.94)')
  ctx.fillStyle = vig
  ctx.fillRect(0, 0, width, height)

  // Outer card frame
  ctx.strokeStyle = 'rgba(181, 146, 255, 0.28)'
  ctx.lineWidth = 3
  ctx.strokeRect(46, 46, width - 92, height - 92)

  // Top badge
  const badgeText = (params.tag || params.category).toUpperCase().slice(0, 36)
  ctx.font = '700 22px Manrope, Inter, sans-serif'
  const badgeW = ctx.measureText(badgeText).width + 48
  ctx.fillStyle = 'rgba(161, 119, 255, 0.2)'
  ctx.beginPath()
  ctx.roundRect(86, 94, badgeW, 48, 24)
  ctx.fill()
  ctx.strokeStyle = 'rgba(181, 146, 255, 0.45)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = '#d4bdff'
  ctx.fillText(badgeText, 110, 126)

  // Business name + city
  ctx.fillStyle = '#a89bbd'
  ctx.font = '600 26px Manrope, Inter, sans-serif'
  ctx.fillText(`${params.businessName} · ${params.city}`.slice(0, 56), 86, 196)

  // Main headline
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 66px Georgia, serif'
  const nextY = wrapCanvasText(ctx, params.headline, 86, height * 0.44, width - 172, 78)

  // Subline
  ctx.fillStyle = '#d5cce3'
  ctx.font = '500 30px Manrope, Inter, sans-serif'
  wrapCanvasText(ctx, params.subline, 86, Math.max(nextY + 26, height * 0.65), width - 172, 42)

  // Bottom CTA pill
  const ctaText = params.cta.slice(0, 42)
  ctx.font = '700 28px Manrope, Inter, sans-serif'
  const ctaW = Math.min(width - 172, ctx.measureText(ctaText).width + 88)
  ctx.fillStyle = '#9a68ff'
  ctx.beginPath()
  ctx.roundRect(86, height - 188, ctaW, 74, 37)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.fillText(ctaText, 130, height - 141)

  if (params.phone) {
    ctx.fillStyle = '#9c8fb3'
    ctx.font = '600 22px Manrope, Inter, sans-serif'
    ctx.fillText(params.phone, 86, height - 76)
  }

  return canvas.toDataURL('image/png')
}
