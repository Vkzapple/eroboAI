import { ArrowUpRight, Check, Download, Info, NotebookPen, Quote, X } from 'lucide-react'
import { cite, doiUrl, formatDate } from './publications'
import type { LibraryState } from './useLibrary'

export default function LibraryDialog({ state, en }: { state: LibraryState; en: boolean }) {
  const {
    draft,
    paper,
    message,
    draftBlocked,
    saving,
    dialog,
    edit,
    copy,
    update,
    download,
    close,
  } = state
  const t = (id: string, english: string) => (en ? english : id)
  const dateLabel = (s: string) => formatDate(s, en)
  return (
    <>
      <dialog ref={dialog} aria-labelledby="detail" onClose={close}>
        <button
          className="close"
          aria-label={t('Tutup', 'Close')}
          onClick={() => dialog.current?.close()}
        >
          <X />
        </button>
        {paper && (
          <>
            <div className="eyebrow">{t('Detail artikel', 'Article details')}</div>
            <h2 id="detail">{paper.title}</h2>
            <p>{paper.authors}</p>
            <p>
              {paper.journal} · {dateLabel(paper.published)}
            </p>
            <p>{paper.portals?.join(' · ')}</p>
            <p className="paper-doi">DOI: {paper.doi}</p>
            <a
              className="primary resource-link"
              href={doiUrl(paper)}
              target="_blank"
              rel="noopener noreferrer"
            >
              {t('Buka sumber artikel', 'View article source')} <ArrowUpRight aria-hidden="true" />
            </a>
            <blockquote>{cite(paper)}</blockquote>
            <p className="hint">
              <Info />
              {t(
                'Periksa data artikel dan sesuaikan format sitasi sebelum mengutip.',
                'Check the metadata and citation style before citing.',
              )}
            </p>
            <div className="actions">
              <button onClick={() => copy(paper)}>
                <Quote />
                {t('Salin referensi', 'Copy reference')}
              </button>
              <button onClick={() => edit(paper.doi, paper.title)}>
                <NotebookPen />
                {t('Buat draf', 'Create draft')}
              </button>
            </div>
          </>
        )}
        {draft && (
          <>
            <h2 id="detail">{t('Draf proposal', 'Proposal draft')}</h2>
            <textarea
              aria-label={t('Draf proposal', 'Proposal draft')}
              value={draft.body}
              onChange={(e) =>
                update({
                  ...draft,
                  body: e.target.value,
                  title: e.target.value.split('\n')[0] || t('Tanpa judul', 'Untitled'),
                })
              }
            />
            <p>
              {saving
                ? t('Menyimpan…', 'Saving…')
                : draftBlocked
                  ? t('Perubahan belum disimpan.', 'Changes not saved.')
                  : t(
                      'Draf tersimpan di Koleksi pada peramban ini.',
                      'Edits are saved to your library in this browser.',
                    )}
            </p>
            <button className="primary" onClick={download}>
              <Download />
              {t('Unduh .txt', 'Download .txt')}
            </button>
          </>
        )}
        {message && <p role="status">{message}</p>}
      </dialog>
      {message && !paper && !draft && (
        <div role="status" className="toast">
          <Check />
          {message}
        </div>
      )}
    </>
  )
}
