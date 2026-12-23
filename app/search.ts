import initial from './catalog-data.json'
import { fields } from './fields'
import { isPaper, type Paper, type Results } from './publications'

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

const fieldTerms = new Map(fields.map(([id, en]) => [id.toLowerCase(), en.toLowerCase()]))
let cached: { url: string; expires: number; data: Catalog } | undefined
async function loadCatalog(): Promise<Catalog> {
  const endpoint =
    process.env.EROBO_CATALOG_URL ||
    (process.env.API_URL
      ? process.env.API_URL + '/snapshot'
      : !process.env.VERCEL && !process.env.EROBO_STANDALONE
        ? 'http://127.0.0.1:8000/snapshot'
        : undefined)
  if (cached && endpoint === cached.url && cached.expires > Date.now()) return cached.data
  if (endpoint) {
    try {
      const response = await fetch(endpoint, {
        cache: 'no-store',
        signal: AbortSignal.timeout(4000),
      })
      if (response.ok) {
        const data = await response.json()
        if (Array.isArray(data?.items) && data.items.every(isPaper)) {
          const items = (data.items as Paper[]).filter(
            (p) => Number(p.published.slice(0, 4)) >= 2021,
          )
          const catalog: Catalog = {
            ...initial,
            ...data,
            items,
            size: items.length,
            sources: data.sources ?? [],
            trends: data.trends ?? null,
            groups: data.groups ?? initial.groups,
            patterns: initial.patterns,
            names: initial.names,
            aliases: initial.aliases,
          }
          cached = {
            url: endpoint,
            expires: Date.now() + (process.env.EROBO_CATALOG_URL ? 300000 : 15000),
            data: catalog,
          }
          return catalog
        }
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
    filter: 'from-pub-date:2021-01-01,type:journal-article,type:proceedings-article',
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
    if (!work.DOI || !parts?.length || !(parts[0] >= 2021) || !work.title?.[0]) return []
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

function buildIndex(data: Catalog) {
  const postings = new Map<string, number[]>()
  const categories = new Map<string, Paper[]>()
  const texts = data.items.map((p, id) => {
    const text = [p.title, p.authors, p.journal, p.doi].join('\n').toLowerCase()
    const seen = new Set<string>()
    for (let i = 0; i + 2 < text.length; i++) {
      const gram = text.slice(i, i + 3)
      if (seen.has(gram)) continue
      seen.add(gram)
      if (!postings.has(gram)) postings.set(gram, [])
      postings.get(gram)!.push(id)
    }
    return text
  })
  return (term: string, robot: string | null, pattern: RegExp | null) => {
    if (robot && pattern) {
      if (!categories.has(robot))
        categories.set(
          robot,
          data.items.filter((p) => pattern.test(p.title)),
        )
      return categories.get(robot)!
    }
    if (!term) return data.items
    const subjects: Record<string, RegExp> = {
      metallurgy: /metallurg|metalurgi/i,
      'metal alloys': /\bmetal(?:lic)? alloys?\b|\balloys? of metals?\b/i,
      'heat treatment': /\bheat[- ]treatment/i,
      science: /science|physics|biology|chemistry|astrophysics|neuroscience/i,
      mathematics: /mathematics|mathematical|algebra|differential equations|statistics/i,
      'artificial intelligence':
        /artificial intelligence|language models?|generative ai|ai agents?|multimodal learning|machine learning/i,
    }
    const subject = term === 'ai' ? 'artificial intelligence' : term
    if (Object.hasOwn(subjects, subject)) {
      if (!categories.has(subject))
        categories.set(
          subject,
          data.items.filter((p) => subjects[subject].test(p.title)),
        )
      return categories.get(subject)!
    }
    if (/^sports?$/.test(term)) return data.items.filter((p) => /\bsports?\b/i.test(p.title))
    let ids: number[] | undefined
    for (let i = 0; i + 2 < term.length; i++) {
      const list = postings.get(term.slice(i, i + 3))
      if (!list) return []
      if (!ids || list.length < ids.length) ids = list
    }
    if (!ids) return data.items.filter((_, id) => texts[id].includes(term))
    return ids.filter((id) => texts[id].includes(term)).map((id) => data.items[id])
  }
}
const indexes = new WeakMap<Catalog, ReturnType<typeof buildIndex>>()
export async function search(params: URLSearchParams): Promise<Results> {
  const data = await loadCatalog()
  const q = (params.get('q') || '').trim().toLowerCase()
  const source = params.get('source')
  const sort = params.get('sort')
  const offset = (Number(params.get('page')) - 1) * 12
  const robot = Object.hasOwn(data.names, q) ? data.names[q] : null
  const term = Object.hasOwn(data.aliases, q) ? data.aliases[q][0] : (fieldTerms.get(q) ?? q)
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
    if (!indexes.has(data)) indexes.set(data, buildIndex(data))
    items = indexes.get(data)!(term, robot, pattern).filter(
      (p) => !source || p.portals.includes(source),
    )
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
