import { useState } from 'react'
import { ArrowUpRight, FilePenLine, TrendingUp } from 'lucide-react'
import { formatDate, type Snapshot, type Trend } from './publications'

function researchQuestion(item: Trend, en: boolean) {
  const [first, second] = item.terms || []
  if (first && second) {
    if (/education|teaching|learning/i.test(item.name))
      return en
        ? `How do studies of “${first}” measure “${second}”, and what could be tested at school?`
        : `Bagaimana studi tentang “${first}” mengukur “${second}”, dan apa yang bisa diuji di sekolah?`
    if (/model|data|distribution|climate|carbon/i.test(item.name))
      return en
        ? `What data would you need to study the relationship between “${first}” and “${second}” across regions?`
        : `Data apa yang diperlukan untuk meneliti hubungan “${first}” dan “${second}” di beberapa wilayah?`
    return en
      ? `How do recent studies connect “${first}” with “${second}”? Where do their findings differ?`
      : `Bagaimana penelitian terbaru mengaitkan “${first}” dengan “${second}”? Apa perbedaan temuan antarstudi?`
  }
  return en
    ? 'Which findings on ' + item.name + ' could be tested with local data?'
    : 'Temuan mana yang dapat diuji dengan data lokal untuk topik ' + item.name + '?'
}

type ResearchIdeasProps = {
  snapshot?: Snapshot | null
  en: boolean
  edit: (key: string, title: string, question: string, references: string) => void
}

export default function ResearchIdeas({ snapshot, en, edit }: ResearchIdeasProps) {
  const t = (id: string, english: string) => (en ? english : id)
  const dateLabel = (s: string) => formatDate(s, en)
  const [growth, setGrowth] = useState(false)

  const trends = [...(snapshot?.items || [])].sort((a, b) =>
    growth ? b.count - b.prior - (a.count - a.prior) : b.count - a.count,
  )
  return (
    <section className="radar">
      {!snapshot ? (
        <div className="empty">
          {t(
            'Tren belum tersedia. Periksa sinkronisasi OpenAlex.',
            'Trends unavailable. Check the OpenAlex sync.',
          )}
        </div>
      ) : (
        <>
          <div className="trendHead">
            <div>
              <h2>
                <TrendingUp />
                {t('Tren publikasi global', 'Global publication trends')}
              </h2>
              <p>
                OpenAlex · {dateLabel(snapshot.start)} – {dateLabel(snapshot.end)}
              </p>
            </div>
            <div className="switch">
              <button aria-pressed={!growth} onClick={() => setGrowth(false)}>
                {t('Volume', 'Volume')}
              </button>
              <button aria-pressed={growth} onClick={() => setGrowth(true)}>
                {t('Kenaikan', 'Growth')}
              </button>
            </div>
          </div>
          <details>
            <summary>{t('Cara membaca data', 'How to read the data')}</summary>
            {t('Periode pembanding', 'Article counts compared with')} {dateLabel(snapshot.previous)}{' '}
            – {dateLabel(snapshot.previousEnd)}.{' '}
            {t(
              'Kami membandingkan topik yang masuk 100 besar OpenAlex di kedua periode. Pilihan ini mencakup empat topik terbesar dan hingga enam topik lain dengan kenaikan jumlah artikel terbesar. Indeks dapat berubah. Pertanyaan disusun dari kata kunci yang berulang dalam sampel hingga 15 artikel dengan DOI per topik. Periksa relevansi dan kebaruan sebelum membuat proposal.',
              'We compare topics in the OpenAlex top 100 in both periods. This selection includes the four largest topics and up to six others with the largest absolute gains. Indexing may change. Prompts use recurring keywords from up to 15 DOI-linked articles per topic. Check relevance and novelty before drafting.',
            )}
          </details>
          <div className="ideas">
            {trends.map((item, index) => {
              const change = item.count - item.prior
              const question = researchQuestion(item, en)
              const refs = item.examples.map((e) => e.title + ' ' + e.doi).join('\n')
              return (
                <article key={item.id}>
                  <div className="rank">
                    <span>#{String(index + 1).padStart(2, '0')}</span>
                    <strong>
                      {item.count.toLocaleString(en ? 'en-US' : 'id-ID')} {t('artikel', 'articles')}
                    </strong>
                    <b>
                      {change > 0 ? '+' : ''}
                      {change}
                    </b>
                  </div>
                  <h2>{item.name}</h2>
                  <p>{question}</p>
                  <div className="evidence">{t('Bacaan awal', 'Suggested reading')}</div>
                  {item.examples.map((e) => (
                    <a
                      className="example"
                      href={e.doi}
                      key={e.doi}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <ArrowUpRight />
                      {e.title}
                    </a>
                  ))}
                  <div className="actions">
                    <button onClick={() => edit(item.id, item.name, question, refs)}>
                      <FilePenLine />
                      {t('Buat draf', 'Draft proposal')}
                    </button>
                    <a
                      href={'https://openalex.org/works?filter=primary_topic.id:' + item.id}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      OpenAlex <ArrowUpRight />
                    </a>
                  </div>
                </article>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}
