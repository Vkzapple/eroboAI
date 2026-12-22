'use client'

import { useState } from 'react'
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  LibraryBig,
  Lightbulb,
  Search,
  SlidersHorizontal,
  X,
  Layers3,
  NotebookPen,
  Globe2,
  Orbit,
  Telescope,
  Bot,
} from 'lucide-react'
import Artwork from './Artwork'

import type { Props } from './publications'
import { useLibrary } from './useLibrary'
import PaperCard from './PaperCard'
import LibraryDialog from './LibraryDialog'
import { fields, suggestedFields, featuredFields } from './fields'
import ResearchIdeas from './ResearchIdeas'

const colors: Record<string, string> = {
  Crossref: '#126f62',
  DOAJ: '#b64c28',
  'Europe PMC': '#2766aa',
  OpenAlex: '#734ea0',
  PubMed: '#214a78',
}
export default function Catalog({ data, q, source, page, sort, view, en, online }: Props) {
  const t = (id: string, english: string) => (en ? english : id)
  const state = useLibrary(data?.items || [], en)
  const { saved, notes, blocked, edit } = state
  const [expanded, setExpanded] = useState(false)
  function changeLanguage(lang: string) {
    document.cookie = 'erobo-lang=' + lang + '; path=/; max-age=31536000; SameSite=Lax'
    location.reload()
  }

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
  const side = (
    <>
      <section className="box">
        <h3>
          <Layers3 /> {t('Sumber jurnal', 'Sources')}
        </h3>
        <a
          className={'feed ' + (!source && !online ? 'on' : '')}
          href={url({ source: '', online: '0' })}
        >
          <LibraryBig />
          {t('Semua sumber', 'All sources')} <b>{data?.size ?? '–'}</b>
        </a>
        {data?.sources.map((f) => (
          <a
            key={f.source}
            title={
              f.success
                ? t('Terakhir berhasil ', 'Last updated ') + f.success.slice(0, 10)
                : t('Belum diperbarui', 'Not yet updated')
            }
            className={'feed ' + (source === f.source ? 'on' : '')}
            href={url({ source: f.source, online: '0' })}
          >
            <i style={{ background: colors[f.source] }} />
            {f.source}
            {f.error && <small>{t('Gagal diperbarui', 'Update failed')}</small>}
            <b>{f.count}</b>
          </a>
        ))}
        <p className="hint">
          {t(
            'Satu artikel bisa terindeks di beberapa sumber.',
            'One article can appear in multiple indexes.',
          )}
        </p>
      </section>
      <section className="prompt">
        <Lightbulb />
        <h3>{t('Belum punya topik?', 'Looking for a topic?')}</h3>
        <p>
          {t(
            'Mulai dari pertanyaan sederhana untuk menyusun proposal KTI.',
            'Compare recent publications to start a research proposal.',
          )}
        </p>
        <a href="/?view=ideas">
          {t('Jelajahi ide riset', 'Explore research ideas')} <ArrowRight />
        </a>
      </section>
    </>
  )
  return (
    <>
      <header>
        <div className="wrap bar">
          <a className="logo" href="/">
            <span>
              <Orbit />
            </span>
            EROBO
          </a>
          <nav>
            <a className={home ? 'active' : ''} href="/">
              <Compass />
              {t('Jelajahi', 'Explore')}
            </a>
            <a className={explore ? 'active' : ''} href="/?view=ideas">
              <Lightbulb />
              {t('Ide Riset', 'Research ideas')}
            </a>
          </nav>
          <div className="language">
            <Globe2 />
            {['id', 'en'].map((lang) => (
              <button
                key={lang}
                aria-label={lang === 'en' ? 'English' : 'Bahasa Indonesia'}
                aria-pressed={en === (lang === 'en')}
                onClick={() => changeLanguage(lang)}
              >
                {lang.toUpperCase()}
              </button>
            ))}
          </div>
          <a className={'collection ' + (library ? 'active' : '')} href="/?view=library">
            <Bookmark />
            {t('Koleksi', 'Library')} <b>{saved.length}</b>
          </a>
        </div>
      </header>
      <main className="wrap">
        {blocked && (
          <p role="alert">
            {t(
              'Penyimpanan browser tidak tersedia. Unduh draf sebelum meninggalkan halaman.',
              'Browser storage unavailable. Download your draft before leaving.',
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
                  'Temukan artikel, prosiding, dan ide untuk penelitianmu.',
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
                  {t('Katalog belum terhubung ke API.', 'Catalog connection unavailable.')}{' '}
                  <a href="/">{t('Coba lagi', 'Try again')}</a>
                </div>
              ) : !results.length ? (
                <div className="empty">
                  <BookOpen />
                  {library
                    ? t('Belum ada artikel tersimpan.', 'No saved articles yet.')
                    : t('Belum ada hasil. Coba topik lain.', 'No results yet. Try another topic.')}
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
          <strong>EROBO</strong> E-Research of Budi Utomo
        </footer>
      </main>
      <LibraryDialog state={state} en={en} />
    </>
  )
}
