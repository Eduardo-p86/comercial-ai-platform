import { getLeadById } from '@/lib/db'
import { notFound } from 'next/navigation'
import LeadDetail from './lead-detail'

export const dynamic = 'force-dynamic'

export default async function LeadPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const lead = getLeadById(id)
  if (!lead) notFound()

  return <LeadDetail lead={lead} />
}
