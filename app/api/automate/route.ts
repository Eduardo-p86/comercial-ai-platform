import { NextRequest } from 'next/server'
import { createLead, getLeadById, updateLead } from '@/lib/db'
import { executeSearch } from '@/lib/search-engine'
import { generateAiMessageOrStrategy, generateAiSite } from '@/lib/ai-generator'
import { getTokenForProvider, pickDeployProvider, publishSiteToCloud, readDeployConfig, validateDeployToken } from '@/lib/deploy'
import { buildBrPhoneCandidates, getWhatsAppStatus, sendWhatsAppMessage } from '@/lib/whatsapp'
import { findSentMessage } from '@/lib/sent-history'

export const runtime = 'nodejs'

export interface AutomateItemUpdate {
  index: number
  total: number
  placeId: string
  leadId?: string
  name: string
  city: string
  phone: string
  status: 'saving' | 'building_site' | 'publishing' | 'writing_message' | 'sending' | 'sent' | 'prepared' | 'already_contacted' | 'no_whatsapp' | 'failed'
  publishedUrl?: string
  message?: string
  error?: string
  sentAt?: string
}

async function interruptibleSleep(seconds: number, signal: AbortSignal, onTick: (remaining: number) => void) {
  for (let rem = seconds; rem > 0; rem--) {
    if (signal.aborted) return
    onTick(rem)
    await new Promise<void>(resolve => {
      const t = setTimeout(resolve, 1000)
      signal.addEventListener('abort', () => {
        clearTimeout(t)
        resolve()
      }, { once: true })
    })
  }
}

export async function POST(req: NextRequest) {
  let body: {
    service?: string
    niche?: string
    city?: string
    refine?: string
    quantity?: number
    onlyWithoutSite?: boolean
    onlyMobileWhatsApp?: boolean
    skipAlreadyContacted?: boolean
    publishSite?: boolean
    sendWhatsApp?: boolean
    delayMinSec?: number
    delayMaxSec?: number
    siteTemplate?: string
  }
  try {
    body = await req.json()
  } catch {
    return new Response(JSON.stringify({ error: 'Payload inválido.' }), { status: 400 })
  }

  const service = (body.service || 'sites').trim()
  const niche = (body.niche || '').trim()
  const city = (body.city || '').trim()
  const refine = (body.refine || '').trim()
  const quantity = Math.min(100, Math.max(1, Number(body.quantity) || 5))
  const onlyWithoutSite = typeof body.onlyWithoutSite === 'boolean' ? body.onlyWithoutSite : service === 'sites'
  const onlyMobileWhatsApp = body.onlyMobileWhatsApp !== false
  const skipAlreadyContacted = body.skipAlreadyContacted !== false
  const publishSite = body.publishSite !== false
  const sendWhatsApp = body.sendWhatsApp !== false
  const delayMinSec = Math.max(5, Math.min(180, Number(body.delayMinSec) || 15))
  const delayMaxSec = Math.max(delayMinSec, Math.min(300, Number(body.delayMaxSec) || 35))
  const siteTemplate = (body.siteTemplate || 'auto').trim()

  if (!niche || !city) {
    return new Response(JSON.stringify({ error: 'Nicho e cidade são obrigatórios.' }), { status: 400 })
  }

  const encoder = new TextEncoder()
  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: string, data: unknown) => {
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`))
        } catch {
          // Stream closed by client abort
        }
      }

      const abortSignal = req.signal

      try {
        if (sendWhatsApp) {
          send('log', { step: 'preflight', message: 'Verificando conexão do WhatsApp...', progress: 2 })
          const wa = await getWhatsAppStatus()
          if (!wa.connected) {
            send('error', {
              error: 'WhatsApp não conectado. Escaneie o QR Code (ou configure sua API externa) acima antes de iniciar o envio automático.',
            })
            return
          }
        }

        const deployCfg = readDeployConfig()
        const deployProvider = publishSite ? pickDeployProvider(deployCfg) : null
        if (publishSite && !deployProvider) {
          send('log', {
            step: 'preflight',
            message: 'Aviso: nenhuma hospedagem gratuita configurada — sites serão salvos apenas localmente (vincule a Vercel em Meus Leads para gerar URL pública).',
            progress: 4,
          })
        } else if (publishSite && deployProvider) {
          const tok = getTokenForProvider(deployCfg, deployProvider)
          if (tok) {
            send('log', { step: 'preflight', message: `Verificando permissão da hospedagem (${deployProvider.toUpperCase()})...`, progress: 4 })
            const tokenCheck = await validateDeployToken(deployProvider, tok)
            if (!tokenCheck.ok) {
              send('error', { error: tokenCheck.error || 'Token de hospedagem sem permissão.' })
              return
            }
          }
        }

        const pagesNeeded = quantity <= 10 ? 3 : quantity <= 30 ? 6 : 10
        send('log', {
          step: 'search',
          message: `Buscando ${niche} em ${city} para selecionar ${quantity} alvos...`,
          progress: 8,
        })

        const searchRes = await executeSearch(
          {
            service,
            niche,
            city,
            refine,
            pages: pagesNeeded,
            onlyWithoutSite,
            deepVerify: true,
            includeOsm: true,
          },
          ev => {
            if (!abortSignal.aborted) {
              send('log', {
                step: 'search',
                message: ev.message,
                progress: 8 + Math.round((ev.progress / 100) * 22),
              })
            }
          }
        )

        if (abortSignal.aborted) return

        let skippedAlreadyContactedCount = 0
        const candidates = searchRes.results.filter(r => {
          if (skipAlreadyContacted) {
            const match = r.alreadyContacted
              ? { alreadySent: true }
              : findSentMessage({
                  placeId: r.placeId,
                  cid: r.cid,
                  phone: r.phone,
                  whatsapp: r.whatsapp,
                  name: r.name,
                  city: r.city,
                })
            if (match.alreadySent) {
              skippedAlreadyContactedCount++
              return false
            }
          }
          if (sendWhatsApp) {
            if (onlyMobileWhatsApp) return Boolean(r.whatsapp)
            return Boolean(r.whatsapp || r.phone)
          }
          return true
        })

        if (skippedAlreadyContactedCount > 0) {
          send('log', {
            step: 'dedup',
            message: `Verificação de histórico: ${skippedAlreadyContactedCount} estabelecimento(s) já contatado(s) anteriormente foram pulados.`,
            progress: 31,
          })
        }

        const selected = candidates.slice(0, quantity)
        if (selected.length === 0) {
          send('log', {
            step: 'done',
            message: skippedAlreadyContactedCount > 0
              ? `Nenhum lead novo elegível (${skippedAlreadyContactedCount} estabelecimento(s) encontrados já receberam mensagem anteriormente).`
              : 'Nenhum lead elegível encontrado com esses critérios (verifique se já foram contatados ou desmarque o filtro de WhatsApp móvel).',
            progress: 100,
          })
          send('done', {
            processed: 0,
            sitesCreated: 0,
            publishedCount: 0,
            sentCount: 0,
            failedCount: 0,
            noWhatsAppCount: 0,
            skippedCount: skippedAlreadyContactedCount,
            stoppedByUser: false,
          })
          return
        }

        send('log', {
          step: 'queue',
          message: `${selected.length} estabelecimentos selecionados (de ${candidates.length} elegíveis). Iniciando linha de produção...`,
          progress: 32,
        })

        let processed = 0
        let sitesCreated = 0
        let publishedCount = 0
        let sentCount = 0
        let failedCount = 0
        let noWhatsAppCount = 0
        let skippedInLoop = 0

        for (let i = 0; i < selected.length; i++) {
          if (abortSignal.aborted) break

          const r = selected[i]
          const targetPhone = r.whatsapp || r.phone || ''
          const baseProgress = 32 + Math.round((i / selected.length) * 65)

          const emitItem = (patch: Partial<AutomateItemUpdate>) => {
            send('item', {
              index: i,
              total: selected.length,
              placeId: r.placeId,
              name: r.name,
              city: r.city,
              phone: targetPhone,
              status: 'saving',
              ...patch,
            } satisfies AutomateItemUpdate)
          }

          if (skipAlreadyContacted) {
            const liveCheck = findSentMessage({
              placeId: r.placeId,
              cid: r.cid,
              phone: r.phone,
              whatsapp: r.whatsapp,
              name: r.name,
              city: r.city,
            })
            if (liveCheck.alreadySent) {
              skippedInLoop++
              const when = liveCheck.record?.sentAt ? new Date(liveCheck.record.sentAt).toLocaleDateString('pt-BR') : 'data anterior'
              emitItem({
                leadId: liveCheck.record?.leadId,
                status: 'already_contacted',
                error: `Já contatado em ${when} (${liveCheck.reason || 'histórico'}).`,
                sentAt: liveCheck.record?.sentAt,
              })
              continue
            }
          }

          emitItem({ status: 'saving' })
          send('log', {
            step: `lead_${i}`,
            message: `[${i + 1}/${selected.length}] Salvando ${r.name} e gerando site...`,
            progress: baseProgress,
          })

          const lead = createLead({
            placeId: r.placeId,
            cid: r.cid,
            service,
            name: r.name,
            address: r.address,
            city: r.city,
            state: r.state,
            phone: r.phone,
            phones: r.phones,
            whatsapp: targetPhone,
            email: r.email,
            emails: r.emails,
            website: r.website,
            websiteStatus: r.websiteStatus,
            websiteChecked: r.websiteChecked,
            websiteAudit: r.websiteAudit,
            rating: r.rating,
            reviewCount: r.reviewCount,
            category: r.category,
            photoUrl: r.photoUrl,
            photoAttributions: r.photoAttributions,
            mapsUrl: r.mapsUrl,
            openingHours: r.openingHours,
            signals: r.signals,
            opportunityScore: r.opportunityScore,
            instagramUrl: r.instagramUrl,
            instagramFollowers: r.instagramFollowers,
            instagramChecked: r.instagramChecked,
            facebookUrl: r.facebookUrl,
            tiktokUrl: r.tiktokUrl,
            youtubeUrl: r.youtubeUrl,
            linkedinUrl: r.linkedinUrl,
          })

          emitItem({ leadId: lead.id, status: 'building_site' })

          let siteSlug = lead.outputs?.siteSlug || undefined
          let siteTemplateUsed = lead.outputs?.siteTemplate || undefined
          let siteHtml = lead.outputs?.siteHtml || undefined
          let publishedUrl = lead.outputs?.publishedUrl || undefined
          let deployPath = lead.outputs?.deployPath
          let deployProjectId = lead.outputs?.deployProjectId
          let deployProv = lead.outputs?.deployProvider
          let expiresAt = lead.outputs?.expiresAt

          try {
            const siteRes = await generateAiSite({
              type: 'site',
              leadId: lead.id,
              leadCid: lead.cid,
              siteTemplate,
              templateVariantIndex: i,
              leadName: lead.name,
              leadCity: lead.city,
              leadCategory: lead.category,
              leadSignals: lead.signals.map(s => s.label),
              leadPhone: lead.phone,
              leadAddress: lead.address,
              leadWebsite: lead.website,
              leadPhotoUrl: lead.photoUrl,
              leadRating: lead.rating,
              leadReviewCount: lead.reviewCount,
              leadInstagramUrl: lead.instagramUrl,
              leadMapsUrl: lead.mapsUrl,
              leadOpeningHours: lead.openingHours,
            })
            siteHtml = siteRes.content
            siteSlug = siteRes.slug || siteSlug
            siteTemplateUsed = siteRes.template || siteTemplateUsed
            sitesCreated++

            if (publishSite && deployProvider && siteHtml) {
              emitItem({ leadId: lead.id, status: 'publishing' })
              const pub = await publishSiteToCloud({
                leadId: lead.id,
                slug: siteSlug,
                deployPath,
                name: lead.name,
                city: lead.city,
                html: siteHtml,
              })
              publishedUrl = pub.publishedUrl
              deployPath = pub.deployPath
              deployProjectId = pub.deployProjectId
              deployProv = pub.provider
              expiresAt = pub.expiresAt
              if (pub.localDeleted) {
                siteHtml = undefined
              }
              publishedCount++
            }
          } catch (siteErr) {
            if (siteSlug && siteHtml) {
              const curr = getLeadById(lead.id) || lead
              updateLead(lead.id, {
                outputs: {
                  ...curr.outputs,
                  siteSlug,
                  siteTemplate: siteTemplateUsed,
                  siteHtml,
                },
              })
            }
            const msg = siteErr instanceof Error ? siteErr.message : 'Erro ao criar/publicar site.'
            emitItem({ leadId: lead.id, status: 'failed', error: msg })
            failedCount++
            processed++
            continue
          }

          if (abortSignal.aborted) break

          emitItem({ leadId: lead.id, status: 'writing_message', publishedUrl })
          let messageText = ''
          try {
            const msgRes = await generateAiMessageOrStrategy({
              type: 'message',
              leadName: lead.name,
              leadCity: lead.city,
              leadCategory: lead.category,
              leadSignals: lead.signals.map(s => s.label),
              leadSiteUrl: publishedUrl,
            })
            messageText = msgRes.content
          } catch {
            messageText = `Olá! Montei uma prévia de site para ${lead.name}${publishedUrl ? `: ${publishedUrl}` : ''}. Posso mostrar mais detalhes?`
          }

          const currentLead = getLeadById(lead.id) || lead
          updateLead(lead.id, {
            outputs: {
              ...currentLead.outputs,
              siteSlug,
              siteTemplate: siteTemplateUsed,
              siteHtml,
              publishedUrl,
              deployPath,
              deployProjectId,
              deployProvider: deployProv,
              expiresAt,
              message: messageText,
            },
          })

          if (!sendWhatsApp) {
            emitItem({
              leadId: lead.id,
              status: 'prepared',
              publishedUrl,
              message: messageText,
            })
            processed++
            continue
          }

          emitItem({
            leadId: lead.id,
            status: 'sending',
            publishedUrl,
            message: messageText,
          })

          const candidate = buildBrPhoneCandidates(targetPhone)[0] || targetPhone
          const waRes = await sendWhatsAppMessage({
            phone: candidate,
            whatsapp: targetPhone,
            text: messageText,
            leadId: lead.id,
            placeId: lead.placeId,
            cid: lead.cid,
            leadName: lead.name,
            city: lead.city,
            publishedUrl,
            forceResend: !skipAlreadyContacted,
          })

          const refreshed = getLeadById(lead.id) || lead
          if (waRes.ok) {
            const sentAt = new Date().toISOString()
            updateLead(lead.id, {
              stage: refreshed.stage === 'novo' ? 'contatado' : refreshed.stage,
              outputs: {
                ...refreshed.outputs,
                whatsappSentAt: sentAt,
                whatsappStatus: 'sent',
                whatsappError: undefined,
              },
            })
            sentCount++
            emitItem({
              leadId: lead.id,
              status: 'sent',
              publishedUrl,
              message: messageText,
              sentAt,
            })
          } else if (waRes.alreadySent) {
            skippedInLoop++
            emitItem({
              leadId: lead.id,
              status: 'already_contacted',
              publishedUrl,
              message: messageText,
              error: waRes.error,
              sentAt: waRes.previousRecord?.sentAt,
            })
          } else if (waRes.noWhatsApp) {
            updateLead(lead.id, {
              outputs: {
                ...refreshed.outputs,
                whatsappStatus: 'no_whatsapp',
                whatsappError: waRes.error,
              },
            })
            noWhatsAppCount++
            emitItem({
              leadId: lead.id,
              status: 'no_whatsapp',
              publishedUrl,
              message: messageText,
              error: waRes.error,
            })
          } else {
            updateLead(lead.id, {
              outputs: {
                ...refreshed.outputs,
                whatsappStatus: 'failed',
                whatsappError: waRes.error,
              },
            })
            failedCount++
            emitItem({
              leadId: lead.id,
              status: 'failed',
              publishedUrl,
              message: messageText,
              error: waRes.error,
            })
          }

          processed++

          if (i < selected.length - 1 && !abortSignal.aborted && waRes.ok) {
            const waitSec = delayMinSec + Math.floor(Math.random() * (delayMaxSec - delayMinSec + 1))
            await interruptibleSleep(waitSec, abortSignal, rem => {
              send('wait', { remainingSec: rem, nextIndex: i + 1, total: selected.length })
            })
            send('wait', { remainingSec: 0, nextIndex: i + 1, total: selected.length })
          }
        }

        const totalSkipped = skippedAlreadyContactedCount + skippedInLoop
        const stoppedByUser = abortSignal.aborted
        send('log', {
          step: 'done',
          message: stoppedByUser
            ? `Automação interrompida — ${processed} processados, ${sentCount} mensagens enviadas${totalSkipped > 0 ? `, ${totalSkipped} já contatados pulados` : ''}.`
            : `Automação concluída — ${sitesCreated} sites criados, ${publishedCount} publicados, ${sentCount} WhatsApps enviados${totalSkipped > 0 ? `, ${totalSkipped} já contatados pulados` : ''}.`,
          progress: 100,
        })
        send('done', {
          processed,
          sitesCreated,
          publishedCount,
          sentCount,
          failedCount,
          noWhatsAppCount,
          skippedCount: totalSkipped,
          stoppedByUser,
        })
      } catch (err) {
        send('error', {
          error: err instanceof Error ? err.message : 'Erro inesperado durante a automação.',
        })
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
