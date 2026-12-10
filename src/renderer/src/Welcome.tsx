import { useEffect, useMemo, useState } from 'react'
import type { RecentProject } from '../../../shared/types'
import { Logo } from './icons'

const BADGE_COLORS = ['#e85d4c', '#c9a227', '#3d8bfd', '#7b61ff', '#2f9e6b', '#d4537e', '#5b8def', '#e07a3d']

export function Welcome() {
  const [recent, setRecent] = useState<RecentProject[]>([])
  const [query, setQuery] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [menuPath, setMenuPath] = useState<string | null>(null)

  async function refresh(): Promise<void> {
    setRecent(await window.aitrack.listRecent())
  }

  useEffect(() => {
    void refresh().catch((reason: unknown) => setError(messageOf(reason)))
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'o') {
        event.preventDefault()
        void pick()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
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

  return (
    <div className="welcome">
      <aside className="welcome-side">
        <div className="welcome-brand">
          <Logo size={36} />
          <div>
            <strong>AiTrack</strong>
            <span>0.1.0</span>
          </div>
        </div>
        <button className="side-item" type="button">Проекты</button>
        <p className="side-note">
          Добавьте проект — это папка, в которой появятся задачи. Их можно двигать от идеи к плану и в работу, а если чего-то не хватает, ИИ допишет вопросы прямо в карточку.
        </p>
      </aside>
      <section className="welcome-main">
        <div className="welcome-tools">
          <label className="search">
            <SearchIcon />
            <input
              value={query}
              spellCheck={false}
              placeholder="Поиск проектов"
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          <button className="open-btn" type="button" onClick={() => void pick()} disabled={busy}>
            Добавить
          </button>
        </div>
        {error && <div className="form-error">{error}</div>}
        <div className="project-list">
          {visible.length === 0 ? (
            <div className="empty-projects">{recent.length === 0 ? 'Пока нет проектов' : 'Ничего не нашлось'}</div>
          ) : (
            visible.map((item) => (
              <div className={menuPath === item.path ? 'project-row active' : 'project-row'} key={item.path}>
                <button className="project-open" type="button" onClick={() => void open(item.path)} disabled={busy} title={item.path}>
                  <span className="badge" style={{ background: badgeColor(item.name) }}>{initials(item.name)}</span>
                  <span className="project-text">
                    <span className="project-name">{item.name}</span>
                    <span className="project-path">{item.path}</span>
                  </span>
                </button>
                <div className="row-menu" onMouseDown={(event) => event.stopPropagation()}>
                  <button
                    className="kebab"
                    type="button"
                    aria-label="Действия"
                    aria-expanded={menuPath === item.path}
                    onClick={() => setMenuPath((current) => (current === item.path ? null : item.path))}
                  >
                    ···
                  </button>
                  {menuPath === item.path && (
                    <div className="row-pop">
                      <button type="button" onClick={() => void forget(item.path)}>Убрать из списка</button>
                    </div>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  )
}

function initials(name: string): string {
  const parts = name.split(/[\s._-]+/).filter(Boolean)
  const letters = parts.length >= 2 ? parts[0][0] + parts[1][0] : name.slice(0, 2)
  return letters.toUpperCase()
}

function badgeColor(name: string): string {
  let hash = 0
  for (const char of name) hash = (hash * 31 + char.charCodeAt(0)) >>> 0
  return BADGE_COLORS[hash % BADGE_COLORS.length]
}

function SearchIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.8" />
      <path d="M16 16.5 20 20.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  )
}

function messageOf(reason: unknown): string {
  return reason instanceof Error ? reason.message : 'Не получилось открыть папку'
}
