import { search } from './search'
import Catalog from './Catalog'
import type { Results } from './publications'
import { cookies } from 'next/headers'

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}) {
  const input = await searchParams
  const q = String(input.q || '')
    .trim()
    .slice(0, 150)
  const source = String(input.source || '').slice(0, 40)
  const page = Math.min(100000, Math.max(1, parseInt(String(input.page)) || 1))
  const sort = ['old', 'title'].includes(String(input.sort)) ? String(input.sort) : 'new'
  const view = String(input.view || '')
  const online = input.online === '1' && Boolean(q)
  const en = (await cookies()).get('erobo-lang')?.value === 'en'
  const params = new URLSearchParams({
    q,
    source,
    page: String(page),
    sort,
    online: String(online),
    ideas: String(view === 'ideas'),
  })
  let data: Results | null = null
  try {
    if (process.env.VERCEL || process.env.EROBO_STANDALONE) data = await search(params)
    else {
      const response = await fetch(
        (process.env.API_URL || 'http://127.0.0.1:8000') + '/papers?' + params,
        { cache: 'no-store', signal: AbortSignal.timeout(online ? 16000 : 8000) },
      )
      if (response.ok) data = await response.json()
    }
  } catch (error) {
    console.error('Catalog request failed', error instanceof Error ? error.name : 'Unknown error')
  }
  return <Catalog data={data} {...{ q, source, page, sort, view, online, en }} />
}
