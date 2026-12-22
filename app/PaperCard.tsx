import { ArrowUpRight, BookOpen, Bookmark, NotebookPen, Quote } from 'lucide-react'
import { doiUrl, formatDate, type Paper } from './publications'
import type { LibraryState } from './useLibrary'
type CardProps = { paper: Paper; state: LibraryState; en: boolean; source: string }
export default function PaperCard({ paper: p, state, en, source }: CardProps) {
  const { bookmark, openPaper, edit, copy, saved } = state
  const marked = saved.some((v) => v.doi === p.doi)
  const t = (id: string, english: string) => (en ? english : id)
  const dateLabel = (s: string) => formatDate(s, en)
  return (
    <article className="paper">
      <div className="meta">
        <span className="tag">{source || p.portals?.[0] || t('Jurnal', 'Journal')}</span>
        <time>{dateLabel(p.published)}</time>
        <button
          aria-label={
            marked
              ? t('Hapus dari koleksi', 'Remove from library')
              : t('Simpan artikel', 'Save article')
          }
          aria-pressed={marked}
          onClick={() => bookmark(p)}
        >
          <Bookmark fill={marked ? 'currentColor' : 'none'} />
        </button>
      </div>
      <h2>
        <button onClick={() => openPaper(p)}>{p.title}</button>
      </h2>
      <p className="authors">{p.authors || t('Penulis tidak tercantum', 'Authors unavailable')}</p>
      <p className="journal">
        <BookOpen />
        {p.journal || t('Nama jurnal tidak tersedia', 'Journal unavailable')}
      </p>
      <div className="actions">
        <a href={doiUrl(p)} target="_blank" rel="noopener noreferrer">
          {t('Buka DOI', 'Open DOI')} <ArrowUpRight />
        </a>
        <button onClick={() => copy(p)}>
          <Quote />
          {t('Salin referensi', 'Copy reference')}
        </button>
        <button onClick={() => edit(p.doi, p.title)}>
          <NotebookPen />
          {t('Buat draf', 'Create draft')}
        </button>
      </div>
    </article>
  )
}
