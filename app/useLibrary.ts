import { useState, useEffect, useRef } from 'react'
import { cite, type Paper, type Draft } from './publications'
const libraryKey = 'erobo:library:1'
const draftKey = 'erobo:notes:1'

export function useLibrary(papers: Paper[], en: boolean) {
  const t = (id: string, english: string) => (en ? english : id)
  const [saved, setSaved] = useState<Paper[]>([])
  const [notes, setNotes] = useState<Draft[]>([])
  const [draft, setDraft] = useState<Draft | null>(null)
  const [paper, setPaper] = useState<Paper | null>(null)
  const [message, setMessage] = useState('')
  const [blocked, setBlocked] = useState(false)
  const dialog = useRef<HTMLDialogElement>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  useEffect(() => {
    try {
      setSaved(JSON.parse(localStorage.getItem(libraryKey) || '[]'))
      setNotes(JSON.parse(localStorage.getItem(draftKey) || '[]'))
    } catch {
      setBlocked(true)
    }
  }, [])
  function notify(text: string) {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = setTimeout(() => setMessage(''), 2200)
  }
  function persist(key: string, value: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(value))
      setBlocked(false)
      return true
    } catch {
      setBlocked(true)
      return false
    }
  }
  function bookmark(p: Paper) {
    const exists = saved.some((v) => v.doi === p.doi)
    const next = exists ? saved.filter((v) => v.doi !== p.doi) : [p, ...saved]
    setSaved(next)
    if (!persist(libraryKey, next)) return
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
    setNotes(all)
    persist(draftKey, all)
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
