import { useCallback, useState, useEffect, useRef } from 'react'
import { cite, isPaper, type Paper, type Draft } from './publications'
const libraryKey = 'erobo:library:1'
const draftKey = 'erobo:notes:1'

export function useLibrary(papers: Paper[], en: boolean) {
  const t = (id: string, english: string) => (en ? english : id)
  const [saved, setSaved] = useState<Paper[]>([])
  const [notes, setNotes] = useState<Draft[]>([])
  const [draft, setDraft] = useState<Draft | null>(null)
  const [paper, setPaper] = useState<Paper | null>(null)
  const [message, setMessage] = useState('')
  const [failures, setFailures] = useState<string[]>([])
  const invalid = useRef(new Set<string>())
  const pending = useRef<Draft[] | null>(null)
  const [saving, setSaving] = useState(false)
  const autosave = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const dialog = useRef<HTMLDialogElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const blocked = failures.length > 0
  const flush = useCallback(() => {
    clearTimeout(autosave.current)
    if (!pending.current) return
    if (persist(draftKey, pending.current)) pending.current = null
    setSaving(false)
  }, [])
  useEffect(() => {
    function load<T>(key: string, valid: (v: T) => boolean) {
      try {
        const rows = JSON.parse(localStorage.getItem(key) ?? '[]')
        if (!Array.isArray(rows)) throw new Error('Invalid collection')
        const records = rows.filter((row) => row && typeof row === 'object' && valid(row))
        if (rows.length !== records.length) invalid.current.add(key)
        return records as T[]
      } catch {
        invalid.current.add(key)
        return []
      }
    }
    setSaved(load<Paper>(libraryKey, isPaper))
    setNotes(
      load<Draft>(draftKey, (d) => [d.key, d.title, d.body].every((v) => typeof v === 'string')),
    )
    setFailures([...invalid.current])
    window.addEventListener('pagehide', flush)
    return () => {
      clearTimeout(timer.current)
      window.removeEventListener('pagehide', flush)
      flush()
    }
  }, [flush])
  function notify(text: string) {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = setTimeout(() => setMessage(''), 2200)
  }
  function persist(key: string, value: unknown) {
    try {
      if (invalid.current.has(key)) return false
      localStorage.setItem(key, JSON.stringify(value))
      setFailures((v) => v.filter((k) => k !== key))
      return true
    } catch {
      setFailures((v) => (v.includes(key) ? v : [...v, key]))
      return false
    }
  }
  function bookmark(p: Paper) {
    const exists = saved.some((v) => v.doi === p.doi)
    const next = exists ? saved.filter((v) => v.doi !== p.doi) : [p, ...saved]
    if (!persist(libraryKey, next)) {
      setMessage('')
      return
    }
    setSaved(next)
    notify(
      exists
        ? t('Dihapus dari koleksi', 'Removed from library')
        : t('Ditambahkan ke koleksi', 'Saved to library'),
    )
  }
  function edit(key: string, title: string, question = '', refs = '') {
    const reference = [...papers, ...saved].find((p) => p.doi === key)
    setPaper(null)
    setDraft(
      notes.find((n) => n.key === key) || {
        key,
        title,
        body: [
          title,
          t('Pertanyaan penelitian\n', 'Research question\n') + question,
          t('Tujuan\n', 'Objectives\n'),
          t('Metode dan data\n', 'Methods and data\n'),
          t('Referensi\n', 'References\n') + (reference ? cite(reference) : refs),
        ].join('\n\n'),
      },
    )
    dialog.current?.showModal()
  }
  function update(next: Draft) {
    const all = [next, ...notes.filter((n) => n.key !== next.key)]
    setDraft(next)
    pending.current = all
    setNotes(all)
    setSaving(true)
    clearTimeout(autosave.current)
    autosave.current = setTimeout(flush, 500)
  }
  function download() {
    if (!draft) return
    const a = document.createElement('a')
    a.href = URL.createObjectURL(new Blob([draft.body], { type: 'text/plain;charset=utf-8' }))
    a.download = 'EROBO-draf.txt'
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 1000)
  }
  async function copy(p: Paper) {
    try {
      await navigator.clipboard.writeText(cite(p))
      notify(t('Referensi disalin', 'Reference copied'))
    } catch {
      setPaper(p)
      setDraft(null)
      dialog.current?.showModal()
      notify(t('Pilih dan salin teks referensi di bawah', 'Select and copy the reference below'))
    }
  }

  function openPaper(p: Paper) {
    setDraft(null)
    setPaper(p)
    dialog.current?.showModal()
  }
  function close() {
    flush()
    setPaper(null)
    setDraft(null)
    setMessage('')
  }
  return {
    saved,
    notes,
    draft,
    paper,
    message,
    blocked,
    saving,
    draftBlocked: failures.includes(draftKey),
    dialog,
    bookmark,
    openPaper,
    edit,
    copy,
    update,
    download,
    close,
  }
}
export type LibraryState = ReturnType<typeof useLibrary>
