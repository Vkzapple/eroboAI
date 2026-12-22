import initial from './catalog-data.json'
import type { Paper, Results } from './publications'

type Catalog = Results & {
  names: Record<string, string>
  patterns: Record<string, string>
  aliases: Record<string, string[]>
}
type Work = {
  DOI: string
  title?: string[]
  author?: { given?: string; family?: string; name?: string }[]
  published?: { 'date-parts': number[][] }
  'container-title'?: string[]
}

async function loadCatalog(): Promise<Catalog> {
  const endpoint = process.env.EROBO_CATALOG_URL
  if (endpoint) {
    try {
      const response = await fetch(endpoint, {
        next: { revalidate: 900 },
        signal: AbortSignal.timeout(4000),
      })
      if (response.ok) {
        const data = await response.json()
        if (data?.items?.length && data.trends && data.groups) return data
      }
    } catch {
      console.warn('Using bundled catalog')
    }
  }
  return initial as Catalog
}

async function crossref(term: string) {
  const params = new URLSearchParams({
    'query.title': term,
    filter: 'type:journal-article,type:proceedings-article',
    rows: '20',
  })
  const response = await fetch('https://api.crossref.org/works?' + params, {
    signal: AbortSignal.timeout(10000),
    next: { revalidate: 3600 },
  })
  if (!response.ok) throw Error('Crossref unavailable')
  const works: Work[] = (await response.json()).message.items
  return works.flatMap((work): Paper[] => {
    const parts = work.published?.['date-parts']?.[0]
    if (!work.DOI || !parts?.length || !work.title?.[0]) return []
    return [
      {
        doi: work.DOI.toLowerCase(),
        title: work.title[0].replace(/<[^>]+>/g, ''),
        journal: work['container-title']?.[0] || '',
        portals: ['Crossref'],
        published: parts.map((n) => String(n).padStart(2, '0')).join('-'),
        authors:
          work.author
            ?.map((a) => a.name || [a.given, a.family].filter(Boolean).join(' '))
            .join(', ') || '',
      },
    ]
  })
}

export async function search(params: URLSearchParams): Promise<Results> {
  const data = await loadCatalog()
  const q = (params.get('q') || '').toLowerCase()
  const source = params.get('source')
  const sort = params.get('sort')
  const offset = (Number(params.get('page')) - 1) * 12
  const robot = Object.hasOwn(data.names, q) ? data.names[q] : null
  const term = Object.hasOwn(data.aliases, q) ? data.aliases[q][0] : q
  const pattern = robot ? new RegExp(data.patterns[robot], 'i') : null
  let error = false
  let items: Paper[]
  if (params.get('online') === 'true' && q) {
    try {
      items = (await crossref(robot || term)).filter((p) => !pattern || pattern.test(p.title))
    } catch {
      items = []
      error = true
    }
  } else {
    items = data.items.filter((p) => {
      if (source && !p.portals.includes(source)) return false
      if (pattern) return pattern.test(p.title)
      if (/^sports?$/.test(term)) return /\bsports?\b/i.test(p.title)
      return (
        !term || [p.title, p.doi, p.authors, p.journal].some((v) => v.toLowerCase().includes(term))
      )
    })
  }
  items.sort((a, b) =>
    sort === 'title'
      ? a.title.localeCompare(b.title)
      : (sort === 'old' ? 1 : -1) * a.published.localeCompare(b.published),
  )
  return {
    items: items.slice(offset, offset + 12),
    total: items.length,
    robot,
    error,
    groups: data.groups,
    size: data.size,
    sources: data.sources,
    trends: params.get('ideas') === 'true' ? data.trends : null,
  }
}
