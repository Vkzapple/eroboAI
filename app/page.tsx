import { search } from './search'
import Catalog from './Catalog'
import type { Results } from './publications'
import { cookies } from 'next/headers'

import type { Metadata } from 'next'
import { topics, topicPath } from './site'
import { fields } from './fields'

export async function generateMetadata({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[]>>
}): Promise<Metadata> {
  const p = await searchParams
  const id = (await cookies()).get('erobo-lang')?.value === 'id'
  const topic = topics.find((t) => t === p.q)
  const ideas = p.view === 'ideas'
  const label = id ? fields.find(([, name]) => name === topic)?.[0] : topic
  const section = ideas ? (id ? 'Ide Riset' : 'Research Ideas') : label
  const title = section
    ? section + ' | EROBO'
    : id
      ? 'EROBO | Pencarian Artikel Ilmiah dan Ide Riset'
      : 'EROBO | Research Papers and Ideas for Students'
  const description = ideas
    ? id
      ? 'Bandingkan tren publikasi global dan temukan pertanyaan riset berdasarkan artikel terbaru.'
      : 'Compare global publication trends and explore research questions with supporting papers.'
    : label
      ? id
        ? 'Jelajahi artikel tentang ' +
          label +
          ', cek DOI, dan simpan referensi untuk karya ilmiah.'
        : 'Explore ' +
          label +
          ' research papers, check DOI links and save references for your next project.'
      : id
        ? 'Telusuri artikel jurnal dan makalah konferensi dari lima sumber ilmiah bersama E-Research of Budi Utomo.'
        : 'Search journal articles and conference papers from five scholarly indexes with E-Research of Budi Utomo. Save citations and draft research proposals.'
  const canonical = ideas ? '/?view=ideas' : topic ? topicPath(topic) : '/'
  const index =
    (!p.view || ideas) &&
    (!p.q || !!topic) &&
    !(ideas && p.q) &&
    !p.source &&
    (!p.page || p.page === '1') &&
    p.online !== '1' &&
    (!p.sort || p.sort === 'new')
  const images = ['/research.jpg']
  return {
    title,
    description,
    robots: { index, follow: true },
    alternates: index ? { canonical } : undefined,
    openGraph: {
      title,
      description,
      url: canonical,
      siteName: 'EROBO',
      type: 'website',
      locale: id ? 'id_ID' : 'en_US',
      images,
    },
    twitter: { card: 'summary_large_image', title, description, images },
  }
}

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
  const en = (await cookies()).get('erobo-lang')?.value !== 'id'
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
    data = await search(params)
  } catch (error) {
    console.error('Catalog request failed', error instanceof Error ? error.name : 'Unknown error')
  }
  return <Catalog data={data} {...{ q, source, page, sort, view, online, en }} />
}
