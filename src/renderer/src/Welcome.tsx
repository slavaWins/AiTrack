import { useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import type { RecentProject } from '../../../shared/types'
import { LANGS, LANG_NAMES, errorText, locale } from '../../../shared/i18n'
import { Logo } from './icons'
import { useLang, useT } from './i18n'
import { ThemeToggle } from './theme'

const BADGE_COLORS = [
  ['#e5534b', '#b8302a'],
  ['#d29922', '#a87612'],
  ['#3574f0', '#2257c4'],
  ['#8957e5', '#6a3bc4'],
  ['#2ea043', '#1f7a32'],
  ['#db61a2', '#b03f80'],
  ['#1f9cbf', '#147796'],
  ['#e07a3d', '#b95a22']
]

const VERSION = '0.1.0'

export function Welcome() {
  const [recent, setRecent] = useState<RecentProject[]>([])
  const [loaded, setLoaded] = useState(false)
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [menuPath, setMenuPath] = useState<string | null>(null)
  const [cursor, setCursor] = useState(0)
  const searchRef = useRef<HTMLInputElement>(null)
  const t = useT()

  async function refresh(): Promise<void> {
    setRecent(await window.aitrack.listRecent())
  }

  useEffect(() => {
    void refresh()
      .catch((reason: unknown) => setError(messageOf(reason)))
      .finally(() => setLoaded(true))
  }, [])

  useEffect(() => {
    if (!menuPath) return
    const close = () => setMenuPath(null)
    window.addEventListener('mousedown', close)
    return () => window.removeEventListener('mousedown', close)
  }, [menuPath])

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return recent
    return recent.filter((item) => item.name.toLowerCase().includes(needle) || item.path.toLowerCase().includes(needle))
  }, [recent, query])

  useEffect(() => {
    setCursor(0)
  }, [query])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'o') {
        event.preventDefault()
        void pick()
        return
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault()
        searchRef.current?.focus()
        return
      }
      if (menuPath || visible.length === 0) return
      if (event.key === 'ArrowDown') {
        event.preventDefault()
        setCursor((value) => Math.min(value + 1, visible.length - 1))
      } else if (event.key === 'ArrowUp') {
        event.preventDefault()
        setCursor((value) => Math.max(value - 1, 0))
      } else if (event.key === 'Enter' && document.activeElement === searchRef.current) {
        event.preventDefault()
        const item = visible[cursor]
        if (item) void open(item.path)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  async function pick(): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      await window.aitrack.pickFolder()
    } catch (reason) {
      setError(messageOf(reason))
    } finally {
      setBusy(false)
    }
  }

  async function open(folder: string): Promise<void> {
    setBusy(true)
    setError(null)
    try {
      await window.aitrack.openProject(folder)
    } catch (reason) {
      setError(messageOf(reason))
    } finally {
      setBusy(false)
    }
  }

  async function forget(folder: string): Promise<void> {
    setMenuPath(null)
    setRecent(await window.aitrack.forgetRecent(folder))
  }

  const empty = loaded && recent.length === 0

  return (
    <div className="welcome">
      <aside className="welcome-side">
        <div className="welcome-brand">
          <div className="welcome-logo">
            <Logo size={26} />
          </div>
          <div className="welcome-brand-text">
            <strong>AiTrack</strong>
            <span>{VERSION}</span>
          </div>
        </div>
        <nav className="welcome-nav">
          <button className="welcome-nav-item on" type="button">
            <FolderIcon />
            {t('welcome.projects')}
          </button>
        </nav>
        <div className="welcome-side-foot">
          <p>
            {t('welcome.noteBefore')} <code>.aitrack</code>{t('welcome.noteAfter')}
          </p>
          <div className="welcome-keys">
            <span><kbd>Ctrl</kbd><kbd>O</kbd> {t('welcome.keyOpen')}</span>
            <span><kbd>Ctrl</kbd><kbd>F</kbd> {t('welcome.keySearch')}</span>
          </div>
          <div className="welcome-foot-row">
            <LangMenu />
            <ThemeToggle className="welcome-theme" />
          </div>
        </div>
      </aside>

      <section className="welcome-main">
        {empty ? (
          <div className="welcome-hero">
            <div className="welcome-hero-logo">
              <Logo size={84} />
            </div>
            <h1>{t('welcome.heroTitle')}</h1>
            <p>{t('welcome.heroText1')}<br />{t('welcome.heroText2')}</p>
            <div className="welcome-tiles">
              <button className="welcome-tile" type="button" onClick={() => void pick()} disabled={busy}>
                <span className="welcome-tile-icon"><PlusIcon /></span>
                <span>{t('welcome.heroTile')}</span>
              </button>
            </div>
            {error && <div className="form-error">{error}</div>}
          </div>
        ) : (
          <>
            <div className="welcome-tools">
              <label className="search">
                <SearchIcon />
                <input
                  ref={searchRef}
                  value={query}
                  spellCheck={false}
                  placeholder={t('welcome.search')}
                  onChange={(event) => setQuery(event.target.value)}
                />
              </label>
              <button className="ws-btn primary" type="button" onClick={() => void pick()} disabled={busy} title="Ctrl+O">
                <FolderIcon />
                {t('welcome.openFolder')}
              </button>
            </div>
            {error && <div className="form-error">{error}</div>}
            <div className="project-list">
              {loaded && visible.length === 0 ? (
                <div className="empty-projects">{t('welcome.nothingFound', { q: query.trim() })}</div>
              ) : (
                visible.map((item, index) => (
                  <div
                    className={['project-row', menuPath === item.path ? 'active' : '', index === cursor ? 'cursor' : ''].join(' ').trim()}
                    key={item.path}
                    onMouseEnter={() => setCursor(index)}
                  >
                    <button className="project-open" type="button" onClick={() => void open(item.path)} disabled={busy} title={item.path}>
                      <span className="badge" style={badgeStyle(item.name)}>{initials(item.name)}</span>
                      <span className="project-text">
                        <span className="project-name">{item.name}</span>
                        <span className="project-path">{prettyPath(item.path)}</span>
                      </span>
                      <span className="project-when">{ago(item.openedAt, t)}</span>
                    </button>
                    <div className="row-menu" onMouseDown={(event) => event.stopPropagation()}>
                      <button
                        className="kebab"
                        type="button"
                        aria-label={t('welcome.actions')}
                        aria-expanded={menuPath === item.path}
                        onClick={() => setMenuPath((current) => (current === item.path ? null : item.path))}
                      >
                        <DotsIcon />
                      </button>
                      {menuPath === item.path && (
                        <div className="row-pop">
                          <button type="button" onClick={() => void open(item.path)}>{t('welcome.open')}</button>
                          <div className="row-pop-sep" />
                          <button type="button" className="danger" onClick={() => void forget(item.path)}>{t('welcome.forget')}</button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </section>
    </div>
  )
}

function initials(name: string): string {
  const parts = name.split(/[\s._-]+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase()
  const camel = name.match(/[A-ZА-Я]/g)
  if (camel && camel.length >= 2) return (camel[0] + camel[1]).toUpperCase()
  return name.slice(0, 2).toUpperCase()
}

function badgeStyle(name: string): CSSProperties {
  let hash = 2166136261
  for (const char of name) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619) >>> 0
  hash = (hash ^ (hash >>> 15)) >>> 0
  hash = Math.imul(hash, 0x2c1b3c6d) >>> 0
  hash = (hash ^ (hash >>> 12)) >>> 0
  const [from, to] = BADGE_COLORS[hash % BADGE_COLORS.length]
  return { background: `linear-gradient(135deg, ${from}, ${to})` }
}

function prettyPath(path: string): string {
  return path.replace(/^([A-Za-z]):\\Users\\[^\\]+/, '~').replace(/^\/(?:home|Users)\/[^/]+/, '~')
}

function ago(iso: string, t: ReturnType<typeof useT>): string {
  const time = new Date(iso).getTime()
  if (!Number.isFinite(time)) return ''
  const diff = Date.now() - time
  const min = Math.round(diff / 60000)
  if (min < 1) return t('ago.now')
  if (min < 60) return t('ago.min', { n: min })
  const hours = Math.round(min / 60)
  if (hours < 24) return t('ago.hour', { n: hours })
  const days = Math.round(hours / 24)
  if (days === 1) return t('ago.yesterday')
  if (days < 7) return t('ago.day', { n: days })
  return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }).format(new Date(time)).replace(/\.$/, '')
}

function SearchIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M16 16.5 20 20.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function FolderIcon({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M3.5 7.5A1.5 1.5 0 0 1 5 6h4.2l2 2H19a1.5 1.5 0 0 1 1.5 1.5v8A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5v-10Z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function PlusIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function DotsIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <circle cx="12" cy="5.5" r="1.6" />
      <circle cx="12" cy="12" r="1.6" />
      <circle cx="12" cy="18.5" r="1.6" />
    </svg>
  )
}

function messageOf(reason: unknown): string {
  return errorText(reason, 'welcome.openFailed')
}

function GlobeIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
      <path d="M3.5 12h17M12 3.5c2.4 2.3 3.6 5.1 3.6 8.5s-1.2 6.2-3.6 8.5c-2.4-2.3-3.6-5.1-3.6-8.5S9.6 5.8 12 3.5Z" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  )
}

function LangMenu() {
  const t = useT()
  const { lang, setLang } = useLang()
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    window.addEventListener('mousedown', onDown)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('mousedown', onDown)
      window.removeEventListener('keydown', onKey)
    }
  }, [open])

  return (
    <div className="welcome-lang" ref={rootRef}>
      <button
        type="button"
        className="welcome-lang-toggle"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={t('welcome.language')}
        onClick={() => setOpen((value) => !value)}
      >
        <GlobeIcon />
        <span>{LANG_NAMES[lang]}</span>
        <svg className="welcome-lang-caret" width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M2 6.5 5 3.5l3 3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      {open && (
        <ul className="welcome-lang-menu" role="listbox" aria-label={t('welcome.language')}>
          {LANGS.map((item) => (
            <li
              key={item}
              role="option"
              aria-selected={lang === item}
              className={lang === item ? 'on' : ''}
              onClick={() => {
                setLang(item)
                setOpen(false)
              }}
            >
              {LANG_NAMES[item]}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
