import { Globe2, Bookmark, Compass, Lightbulb } from 'lucide-react'
export default function Navigation({
  home,
  explore,
  library,
  en,
  count,
}: {
  home: boolean
  explore: boolean
  library: boolean
  en: boolean
  count: number
}) {
  const t = (id: string, english: string) => (en ? english : id)
  function changeLanguage(lang: string) {
    document.cookie = 'erobo-lang=' + lang + '; path=/; max-age=31536000; SameSite=Lax'
    location.reload()
  }

  return (
    <header>
      <div className="wrap bar">
        <a className="logo" href="/">
          <img src="/erobo.jpg" width="46" height="46" alt="" />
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
          {t('Koleksi', 'Library')} <b>{count}</b>
        </a>
      </div>
    </header>
  )
}
