import { ArrowRight, Layers3, LibraryBig, Lightbulb } from 'lucide-react'
import type { Results } from './publications'
const colors: Record<string, string> = {
  Crossref: '#126f62',
  DOAJ: '#b64c28',
  'Europe PMC': '#2766aa',
  OpenAlex: '#734ea0',
  PubMed: '#214a78',
}
export default function SourcePanel({
  data,
  en,
  source,
  online,
  url,
}: {
  data: Results | null
  en: boolean
  source: string
  online: boolean
  url: (params: Record<string, string>) => string
}) {
  const t = (id: string, english: string) => (en ? english : id)
  return (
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
            'Artikel yang sama dapat tercantum di beberapa indeks.',
            'One article can appear in multiple indexes.',
          )}
        </p>
      </section>
      <section className="prompt">
        <Lightbulb />
        <h3>{t('Masih mencari topik?', 'Looking for a topic?')}</h3>
        <p>
          {t(
            'Bandingkan penelitian terbaru untuk merumuskan pertanyaan riset.',
            'Compare recent publications to start a research proposal.',
          )}
        </p>
        <a href="/?view=ideas">
          {t('Jelajahi ide riset', 'Explore research ideas')} <ArrowRight />
        </a>
      </section>
    </>
  )
}
