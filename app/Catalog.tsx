'use client'

import { useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Search,
  SlidersHorizontal,
  X,
  NotebookPen,
  Telescope,
  Bot,
} from 'lucide-react'
import Navigation from './Navigation'
import SourcePanel from './SourcePanel'
import ResearchSkills from './ResearchSkills'
import { developer } from './site'
import Artwork from './Artwork'

import type { Props } from './publications'
import { useLibrary } from './useLibrary'
import PaperCard from './PaperCard'
import LibraryDialog from './LibraryDialog'
import { fields, suggestedFields, featuredFields } from './fields'
import ResearchIdeas from './ResearchIdeas'

export default function Catalog({ data, q, source, page, sort, view, en, online }: Props) {
  const t = (id: string, english: string) => (en ? english : id)
  const state = useLibrary(data?.items || [], en)
  const { saved, notes, blocked, edit } = state
  const [expanded, setExpanded] = useState(false)
  const [filters, setFilters] = useState(false)
  const library = view === 'library',
    explore = view === 'ideas',
    home = !library && !explore
  const robotics = home && data?.robot
  const category = data?.groups?.find((group) => group.query === robotics)
  const results = library ? saved : data?.items || []
  const url = (changes: Record<string, string>) =>
    '/?' +
    new URLSearchParams({ q, source, sort, online: online ? '1' : '0', ...changes }) +
    '#results'
  const side = <SourcePanel {...{ data, en, source, online, url }} />
  return (
    <>
      <Navigation {...{ home, explore, library, en }} count={saved.length} />
      <main className="wrap">
        {home && <ResearchSkills en={en} />}
        {blocked && (
          <p role="alert">
            {t(
              'Data di peramban tidak dapat dibaca atau disimpan. Unduh draf sebelum meninggalkan halaman.',
              'Browser data could not be read or saved. Download your draft before leaving.',
            )}
          </p>
        )}
        {home ? (
          <section className="hero">
            <Artwork />
            <div className="intro">
              <div className="eyebrow">E-Research of Budi Utomo</div>
              <h1>
                {en ? (
                  <>
                    Explore new <em>frontiers.</em>
                  </>
                ) : (
                  <>
                    Jelajahi dunia <em>riset.</em>
                  </>
                )}
              </h1>
              <p>
                {t(
                  'Telusuri artikel jurnal dan makalah konferensi untuk mengembangkan ide penelitian.',
                  'Find articles, conference papers and ideas for your research.',
                )}
              </p>
              <form action="/#results" role="search">
                <Search />
                <input
                  type="search"
                  aria-label={t('Kata kunci', 'Keywords')}
                  name="q"
                  maxLength={150}
                  defaultValue={q}
                  placeholder={t(
                    'Cari judul, penulis, jurnal, atau DOI…',
                    'Search titles, authors, journals or DOIs…',
                  )}
                />
                {source && <input type="hidden" name="source" value={source} />}
                <input type="hidden" name="sort" value={sort} />
                <button className="primary">
                  {t('Cari', 'Search')} <ArrowRight />
                </button>
              </form>
              <div className="topics">
                <strong>{t('Coba', 'Try')}</strong>
                {suggestedFields.map(([id, key]) => (
                  <a
                    key={key}
                    href={
                      key === 'Robotics'
                        ? '/?q=Robotics#robotics'
                        : url({ q: key, source: '', online: '0' })
                    }
                  >
                    {t(id, key)}
                  </a>
                ))}
              </div>
            </div>
          </section>
        ) : (
          <section className="heading">
            <div className="eyebrow">E-Research of Budi Utomo</div>
            <h1>{library ? t('Koleksi saya', 'My library') : t('Ide riset', 'Research ideas')}</h1>
            <p>
              {library
                ? t(
                    'Artikel dan draf tersimpan di browser ini.',
                    'Articles and drafts are saved in this browser.',
                  )
                : t(
                    'Bandingkan studi terkini dan temukan pertanyaan untuk diteliti.',
                    'Compare recent studies to find your next research question.',
                  )}
            </p>
          </section>
        )}
        {home && (
          <div className="fields">
            <button onClick={() => setExpanded(!expanded)} aria-expanded={expanded}>
              <SlidersHorizontal />
              {expanded ? t('Tutup bidang', 'Hide fields') : t('Semua bidang', 'All fields')}
              <ChevronDown />
            </button>
            {(expanded ? fields : featuredFields).map(([id, key]) => (
              <a
                key={key}
                className={q === key ? 'selected' : ''}
                href={
                  key === 'Robotics'
                    ? '/?q=Robotics#robotics'
                    : url({ q: key, source: '', online: '0' })
                }
              >
                {t(id, key)}
              </a>
            ))}
          </div>
        )}
        {robotics && (
          <section className="robots" id="robotics">
            <h2>
              <Bot />
              {t('Jelajahi robotika', 'Explore robotics')}{' '}
              <b>
                {data?.groups.length} {t('kategori', 'categories')}
              </b>
            </h2>
            <div>
              <a
                className={robotics === 'robotics' ? 'selected' : ''}
                href={url({ q: 'Robotics', source: '', online: '0' }).replace(
                  '#results',
                  '#robotics',
                )}
              >
                {t('Semua robot', 'All robots')}
              </a>
              {data?.groups.map((g) => (
                <a
                  key={g.query}
                  className={robotics === g.query ? 'selected' : ''}
                  href={url({ q: g.en, source: '', online: '0' }).replace('#results', '#robotics')}
                >
                  {t(g.id, g.en)}
                </a>
              ))}
            </div>
          </section>
        )}
        {explore ? (
          <ResearchIdeas snapshot={data?.trends} en={en} edit={edit} />
        ) : (
          <div className="columns" id="results">
            <section>
              <div className="toolbar">
                <h2>
                  {library
                    ? t('Artikel tersimpan', 'Saved articles')
                    : category
                      ? t(category.id, category.en)
                      : robotics
                        ? t('Robotika', 'Robotics')
                        : q || source
                          ? t('Hasil pencarian', 'Search results')
                          : t('Artikel terbaru', 'Latest articles')}{' '}
                  <b>{library ? saved.length : (data?.total ?? 0)}</b>
                </h2>
                {home && (
                  <>
                    <button
                      className="mobile"
                      aria-label={t('Filter sumber', 'Filter sources')}
                      aria-expanded={filters}
                      onClick={() => setFilters(!filters)}
                    >
                      <SlidersHorizontal />
                    </button>
                    <label>
                      <select
                        aria-label={t('Urutkan', 'Sort')}
                        value={sort}
                        onChange={(e) => location.assign(url({ sort: e.target.value }))}
                      >
                        <option value="new">{t('Terbaru', 'Newest')}</option>
                        <option value="old">{t('Terlama', 'Oldest')}</option>
                        <option value="title">{t('Judul A–Z', 'Title A–Z')}</option>
                      </select>
                      <ChevronDown />
                    </label>
                  </>
                )}
              </div>
              {home && filters && <div className="mobilePanel">{side}</div>}
              {home && (q || source) && (
                <div className="criteria">
                  {[category ? t(category.id, category.en) : q, source].filter(Boolean).join(' · ')}
                  <a href="/#results">
                    <X />
                    {t('Hapus filter', 'Clear filters')}
                  </a>
                </div>
              )}
              {home && q && (
                <div className="remote">
                  <Telescope />
                  {online
                    ? t('Hasil langsung dari Crossref', 'Live results from Crossref')
                    : t('Perlu cakupan lebih luas?', 'Need more results?')}
                  <a href={url({ online: online ? '0' : '1', source: '' })}>
                    {online
                      ? t('Kembali ke katalog', 'Back to catalog')
                      : t('Cari di Crossref', 'Search Crossref')}{' '}
                    <ArrowRight />
                  </a>
                </div>
              )}
              {home && data?.error ? (
                <div className="empty">
                  {t(
                    'Crossref tidak merespons. Coba lagi nanti.',
                    'Crossref is unavailable. Try again later.',
                  )}
                </div>
              ) : home && !data ? (
                <div className="empty" role="alert">
                  {t('Katalog belum dapat dimuat.', 'Catalog connection unavailable.')}{' '}
                  <a href="/">{t('Coba lagi', 'Try again')}</a>
                </div>
              ) : !results.length ? (
                <div className="empty">
                  <BookOpen />
                  {library
                    ? t('Belum ada artikel tersimpan.', 'No saved articles yet.')
                    : t(
                        'Belum ada hasil. Coba kata kunci lain.',
                        'No results yet. Try another topic.',
                      )}
                  <a href="/">{t('Jelajahi katalog', 'Explore catalog')} →</a>
                </div>
              ) : null}
              {results.map((p) => (
                <PaperCard key={p.doi} paper={p} state={state} en={en} source={source} />
              ))}
              {home && data && (
                <div className="pages">
                  {page > 1 && (
                    <a href={url({ page: String(page - 1) })}>
                      <ChevronLeft />
                      {t('Sebelumnya', 'Previous')}
                    </a>
                  )}
                  {data.total > 12 && (
                    <span>
                      {page} / {Math.ceil(data.total / 12)}
                    </span>
                  )}
                  {page * 12 < data.total && (
                    <a href={url({ page: String(page + 1) })}>
                      {t('Berikutnya', 'Next')}
                      <ChevronRight />
                    </a>
                  )}
                </div>
              )}
            </section>
            <aside>
              {home ? (
                side
              ) : (
                <section className="box">
                  <h3>
                    <NotebookPen />
                    {t('Draf proposal', 'Proposal draft')}
                  </h3>
                  {notes.map((n) => (
                    <button className="note" key={n.key} onClick={() => edit(n.key, n.title)}>
                      {n.title}
                    </button>
                  ))}
                  <button
                    className="primary"
                    onClick={() => edit(String(Date.now()), t('Proposal baru', 'New proposal'))}
                  >
                    {t('+ Draf baru', '+ New draft')}
                  </button>
                </section>
              )}
            </aside>
          </div>
        )}
        <footer>
          <span>
            <strong>EROBO</strong> · E-Research of Budi Utomo
          </span>
          <span>
            {t('Dikembangkan oleh', 'Developed by')}{' '}
            <a href="mailto:evellykhnz@gmail.com">{developer.name}</a> ·{' '}
            <a href={developer.url} target="_blank" rel="noopener noreferrer">
              {t('Portofolio', 'Portfolio')} ↗
            </a>
          </span>
        </footer>
      </main>
      <LibraryDialog state={state} en={en} />
    </>
  )
}
