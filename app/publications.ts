export type Paper = {
  title: string
  authors: string
  published: string
  doi: string
  journal: string
  portals: string[]
}
export type Feed = { source: string; success: string | null; error: string | null; count: number }
export type Trend = {
  id: string
  name: string
  count: number
  prior: number
  terms?: string[]
  examples: { title: string; doi: string }[]
}
export type Snapshot = {
  start: string
  end: string
  previous: string
  previousEnd: string
  items: Trend[]
}
export type Results = {
  items: Paper[]
  total: number
  size: number
  sources: Feed[]
  trends: Snapshot | null
  error: boolean
  robot: string | null
  groups: { id: string; en: string; query: string }[]
}
export type Props = {
  data: Results | null
  page: number
  source: string
  sort: string
  q: string
  view: string
  en: boolean
  online: boolean
}
export type Draft = { key: string; title: string; body: string }
export const formatDate = (s: string, en: boolean) =>
  s.length === 4
    ? s
    : new Date(s.length === 7 ? s + '-01T12:00:00' : s + 'T12:00:00').toLocaleDateString(
        en ? 'en-GB' : 'id-ID',
        { month: 'short', year: 'numeric', day: s.length === 7 ? undefined : 'numeric' },
      )
export const doiUrl = (p: Paper) =>
  'https://doi.org/' + p.doi.split('/').map(encodeURIComponent).join('/')
export const cite = (p: Paper) =>
  [p.authors, '(' + p.published.slice(0, 4) + ')', p.title.replace(/\.$/, ''), p.journal, doiUrl(p)]
    .filter(Boolean)
    .join('. ')

export function isPaper(value: unknown): value is Paper {
  if (!value || typeof value !== 'object') return false
  const p = value as Partial<Paper>
  return (
    [p.title, p.doi, p.journal, p.published, p.authors].every((v) => typeof v === 'string') &&
    Array.isArray(p.portals) &&
    p.portals.every((v) => typeof v === 'string')
  )
}
