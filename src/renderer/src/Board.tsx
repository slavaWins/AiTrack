import { useEffect, useRef, useState, type DragEvent as ReactDragEvent } from 'react'
import { TITLE_MAX } from '../../../shared/types'
import type { MovePayload, ProjectState, RecentProject, StatusId, StatusKind, Task } from '../../../shared/types'
import { errorText } from '../../../shared/i18n'
import { questionsLabel, statusAiPrompt } from './format'
import { useT } from './i18n'
import { AiIcon, CheckMark, Chevron, Logo, Pencil } from './icons'
import { StatusSettings } from './StatusSettings'
import { TaskPanel } from './TaskPanel'
import { ThemeToggle } from './theme'
import { TitleCounter } from './TitleCounter'

const COLUMN_DRAG = 'application/x-aitrack-status'

interface BoardProps {
  state: ProjectState
}

export function Board({ state }: BoardProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [menu, setMenu] = useState(false)
  const [settings, setSettings] = useState(false)
  const [recent, setRecent] = useState<RecentProject[]>([])
  const [actionError, setActionError] = useState<string | null>(null)
  const [drop, setDrop] = useState<{ status: StatusId; beforeId: string | null } | null>(null)
  const [dragId, setDragId] = useState<string | null>(null)
  const [colDragId, setColDragId] = useState<StatusId | null>(null)
  const [colDrop, setColDrop] = useState<{ beforeId: StatusId | null } | null>(null)
  const dragging = useRef<{ id: string; from: StatusId } | null>(null)
  const colDragging = useRef<StatusId | null>(null)
  const colDropRef = useRef<{ beforeId: StatusId | null } | null>(null)
  const menuRef = useRef<HTMLDivElement>(null)
  const t = useT()

  const selected = selectedId ? findTask(state, selectedId) : null
  const statuses = Object.entries(state.statuses)

  useEffect(() => {
    const end = () => {
      const active = colDragging.current
      const target = colDropRef.current
      dragging.current = null
      colDragging.current = null
      colDropRef.current = null
      setDragId(null)
      setDrop(null)
      setColDragId(null)
      setColDrop(null)
      if (active && target) commitColumnMove(active, target.beforeId)
    }
    window.addEventListener('dragend', end)
    return () => window.removeEventListener('dragend', end)
  }, [])

  useEffect(() => {
    if (!menu) return
    void window.aitrack.listRecent().then(setRecent).catch(() => undefined)
    const onDoc = (event: MouseEvent) => {
      if (!menuRef.current?.contains(event.target as Node)) setMenu(false)
    }
    window.addEventListener('mousedown', onDoc)
    return () => window.removeEventListener('mousedown', onDoc)
  }, [menu])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'o') {
        event.preventDefault()
        void run(() => window.aitrack.pickFolder())
      }
      if (event.key === 'Escape' && colDragging.current) {
        colDropRef.current = null
        setColDrop(null)
      }
      if (event.key === 'Escape' && !selectedId) setMenu(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [selectedId])

  async function run(action: () => Promise<unknown>): Promise<void> {
    try {
      setActionError(null)
      await action()
    } catch (reason) {
      setActionError(errorText(reason))
    }
  }

  function move(payload: MovePayload): void {
    const fromTasks = state.columns[payload.from]
    const toTasks = payload.from === payload.to ? fromTasks : state.columns[payload.to]
    const currentIndex = fromTasks.findIndex((task) => task.id === payload.id)
    if (currentIndex < 0) return
    const targetIndex = payload.beforeId ? toTasks.findIndex((task) => task.id === payload.beforeId) : toTasks.length
    if (payload.from === payload.to && (targetIndex === currentIndex || targetIndex === currentIndex + 1)) return
    void run(() => window.aitrack.moveTask(payload))
  }

  function onDrop(status: StatusId, beforeId: string | null): void {
    const drag = dragging.current
    dragging.current = null
    setDragId(null)
    setDrop(null)
    if (!drag || drag.id === beforeId) return
    move({ id: drag.id, from: drag.from, to: status, beforeId })
  }

  function columnBefore(status: StatusId, event: ReactDragEvent<HTMLElement>): StatusId | null {
    const rect = event.currentTarget.getBoundingClientRect()
    const index = statuses.findIndex(([id]) => id === status)
    if (event.clientX < rect.left + rect.width / 2) return status
    return statuses[index + 1]?.[0] ?? null
  }

  function commitColumnMove(active: StatusId, beforeId: StatusId | null): void {
    if (beforeId === active) return
    void run(() => window.aitrack.moveStatus(active, beforeId))
  }

  function endColumnDrag(): void {
    colDragging.current = null
    colDropRef.current = null
    setColDragId(null)
    setColDrop(null)
  }

  function onColumnDrop(target: StatusId, active: StatusId, event: ReactDragEvent<HTMLElement>): void {
    const beforeId = columnBefore(target, event)
    endColumnDrag()
    commitColumnMove(active, beforeId)
  }

  const errors = Object.values(state.fileErrors)

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" type="button" title={t('board.toProjects')} onClick={() => void run(() => window.aitrack.closeProject())}>
          <Logo />
          <span>AiTrack</span>
        </button>
        <div className="project-wrap" ref={menuRef}>
          <button className="project-btn" type="button" onClick={() => setMenu((open) => !open)}>
            <span className="pdot" />
            <span className="project-name">{state.name}</span>
            <Chevron />
          </button>
          {menu && (
            <div className="menu">
              <div className="menu-path">{state.path}</div>
              <button className="item" type="button" onClick={() => { setMenu(false); setSettings(true) }}>
                {t('board.statuses')}
              </button>
              <button className="item" type="button" onClick={() => { setMenu(false); void run(() => window.aitrack.reveal()) }}>
                {t('board.reveal')}
              </button>
              <button className="item" type="button" onClick={() => { setMenu(false); void run(() => window.aitrack.pickFolder()) }}>
                {t('board.openOther')}
              </button>
              <button className="item" type="button" onClick={() => { setMenu(false); void run(() => window.aitrack.closeProject()) }}>
                {t('board.closeProject')}
              </button>
              {recent.length > 0 && <div className="menu-label">{t('board.recent')}</div>}
              {recent.map((item) => (
                <button
                  key={item.path}
                  className="item recent-menu"
                  type="button"
                  title={item.path}
                  onClick={() => { setMenu(false); void run(() => window.aitrack.openProject(item.path)) }}
                >
                  {item.name}
                </button>
              ))}
            </div>
          )}
        </div>
        <ThemeToggle className="topbar-theme" />
      </header>
      {actionError && !selected && <div className="file-errors">{actionError}</div>}
      {errors.length > 0 && (
        <div className="file-errors">
          {errors.map((error) => (
            <div key={error}>{t('board.fileKept', { error })}</div>
          ))}
        </div>
      )}
      <div
        className="board-scroll"
        onDragLeave={(event) => {
          if (!colDragging.current || event.target !== event.currentTarget) return
          colDropRef.current = null
          setColDrop(null)
        }}
      >
        <div className="board">
          {statuses.map(([status, config]) => (
            <Column
              key={status}
              status={status}
              kind={config.kind}
              title={config.title}
              tasks={state.columns[status] ?? []}
              error={state.fileErrors[status] ?? null}
              dragId={dragId}
              hot={drop?.status === status}
              dropBeforeId={drop?.status === status ? drop.beforeId : undefined}
              columnDragging={colDragId === status}
              columnDropTarget={
                colDrop !== null && (colDrop.beforeId === status || (colDrop.beforeId === null && status === statuses[statuses.length - 1]?.[0]))
              }
              onColumnDragStart={() => {
                dragging.current = null
                setDragId(null)
                setDrop(null)
                colDragging.current = status
                colDropRef.current = null
                setColDragId(status)
                setColDrop(null)
              }}
              onColumnDragOver={(event) => {
                if (!event.dataTransfer.types.includes(COLUMN_DRAG)) return
                const beforeId = columnBefore(status, event)
                colDropRef.current = { beforeId }
                setColDrop({ beforeId })
              }}
              onColumnDrop={(event) => {
                const active = (event.dataTransfer.getData(COLUMN_DRAG) || colDragging.current) as StatusId | null
                if (!active || !state.statuses[active]) return
                onColumnDrop(status, active, event)
              }}
              onCopyAi={() => window.aitrack.copyText(statusAiPrompt(state.path, status, config.title, config.kind, (state.columns[status] ?? []).map((task) => task.file)))}
              onOpen={setSelectedId}
              onRename={(title) => run(() => window.aitrack.updateStatus(status, { title }))}
              onSaveTitle={(id, title) => run(() => window.aitrack.updateTask(status, id, { title }))}
              onCreate={(title) => run(() => window.aitrack.createTask(status, title))}
              onDragStart={(id) => {
                colDragging.current = null
                colDropRef.current = null
                setColDragId(null)
                setColDrop(null)
                dragging.current = { id, from: status }
                setDragId(id)
              }}
              onDragOver={(beforeId) => setDrop({ status, beforeId })}
              onDrop={onDrop}
            />
          ))}
        </div>
      </div>
      {selected && (
        <TaskPanel
          key={selected.id}
          task={selected}
          projectPath={state.path}
          statuses={state.statuses}
          onClose={() => setSelectedId(null)}
          onUpdate={(patch) => window.aitrack.updateTask(selected.status, selected.id, patch)}
          onMove={(to) => window.aitrack.moveTask({ id: selected.id, from: selected.status, to, beforeId: null })}
          onAnswer={(key, answer) => window.aitrack.setPollAnswer(selected.status, selected.id, key, answer)}
          onDelete={async () => {
            await window.aitrack.deleteTask(selected.status, selected.id)
            setSelectedId(null)
          }}
          onCopy={(text) => window.aitrack.copyText(text)}
        />
      )}
      {settings && <StatusSettings state={state} onClose={() => setSettings(false)} />}
    </div>
  )
}

function findTask(state: ProjectState, id: string): Task | null {
  for (const tasks of Object.values(state.columns)) {
    const task = tasks.find((item) => item.id === id)
    if (task) return task
  }
  return null
}

interface ColumnProps {
  status: StatusId
  kind: StatusKind
  title: string
  tasks: Task[]
  error: string | null
  dragId: string | null
  hot: boolean
  dropBeforeId: string | null | undefined
  columnDragging: boolean
  columnDropTarget: boolean
  onColumnDragStart: () => void
  onColumnDragOver: (event: ReactDragEvent<HTMLElement>) => void
  onColumnDrop: (event: ReactDragEvent<HTMLElement>) => void
  onCopyAi: () => Promise<void>
  onOpen: (id: string) => void
  onRename: (title: string) => void
  onSaveTitle: (id: string, title: string) => void
  onCreate: (title: string) => void
  onDragStart: (id: string) => void
  onDragOver: (beforeId: string | null) => void
  onDrop: (status: StatusId, beforeId: string | null) => void
}

function Column({
  status,
  kind,
  title,
  tasks,
  error,
  dragId,
  hot,
  dropBeforeId,
  columnDragging,
  columnDropTarget,
  onColumnDragStart,
  onColumnDragOver,
  onColumnDrop,
  onCopyAi,
  onOpen,
  onRename,
  onSaveTitle,
  onCreate,
  onDragStart,
  onDragOver,
  onDrop
}: ColumnProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(title)
  const [copied, setCopied] = useState(false)
  const skip = useRef(false)
  const t = useT()

  useEffect(() => {
    if (!editing) setDraft(title)
  }, [title, editing])

  const classes = ['column', hot ? 'hot' : '', columnDragging ? 'dragging' : '', columnDropTarget ? 'drop-target' : ''].filter(Boolean).join(' ')

  return (
    <section
      className={classes}
      data-kind={kind}
      onDragOver={(event) => {
        if (error) return
        if (event.dataTransfer.types.includes(COLUMN_DRAG)) {
          event.preventDefault()
          event.stopPropagation()
          onColumnDragOver(event)
          return
        }
        event.preventDefault()
        onDragOver(null)
      }}
      onDrop={(event) => {
        if (error) return
        if (event.dataTransfer.types.includes(COLUMN_DRAG)) {
          event.preventDefault()
          event.stopPropagation()
          onColumnDrop(event)
          return
        }
        event.preventDefault()
        onDrop(status, null)
      }}
    >
      <div
        className="col-head"
        draggable={!editing}
        title={t('board.dragColumn')}
        onDragStart={(event) => {
          event.dataTransfer.effectAllowed = 'move'
          event.dataTransfer.setData(COLUMN_DRAG, status)
          event.dataTransfer.setData('text/plain', status)
          onColumnDragStart()
        }}
      >
        <span className="cdot" data-kind={kind} />
        {editing ? (
          <input
            className="col-rename"
            value={draft}
            autoFocus
            spellCheck={false}
            onChange={(event) => setDraft(event.target.value)}
            onFocus={(event) => event.target.select()}
            onBlur={() => {
              if (skip.current) {
                skip.current = false
                return
              }
              setEditing(false)
              if (draft.trim() && draft.trim() !== title) onRename(draft)
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') event.currentTarget.blur()
              if (event.key === 'Escape') {
                skip.current = true
                setDraft(title)
                setEditing(false)
              }
            }}
          />
        ) : (
          <span className="col-title">{title}</span>
        )}
        <button
          className="icon-btn"
          type="button"
          draggable={false}
          title={t('board.copyStatusForAi')}
          aria-label={t('board.copyStatusForAi')}
          onClick={async () => {
            await onCopyAi()
            setCopied(true)
            setTimeout(() => setCopied(false), 1400)
          }}
        >
          {copied ? <CheckMark /> : <AiIcon />}
        </button>
        <button
          className="icon-btn"
          type="button"
          draggable={false}
          aria-label={t('board.renameColumn')}
          onClick={() => { setDraft(title); setEditing(true) }}
        >
          <Pencil />
        </button>
      </div>
      <div className="col-body">
        {error && <div className="col-error">{error}</div>}
        {tasks.map((task) => (
          <Card
            key={task.id}
            task={task}
            dragging={dragId === task.id}
            dropBefore={dropBeforeId === task.id}
            onOpen={() => onOpen(task.id)}
            onSaveTitle={(title) => onSaveTitle(task.id, title)}
            onDragStart={() => onDragStart(task.id)}
            onDragOver={() => onDragOver(task.id)}
            onDrop={() => onDrop(status, task.id)}
          />
        ))}
        {!error && <AddTask onCreate={onCreate} />}
      </div>
    </section>
  )
}

function Card({
  task,
  dragging,
  dropBefore,
  onOpen,
  onSaveTitle,
  onDragStart,
  onDragOver,
  onDrop
}: {
  task: Task
  dragging: boolean
  dropBefore: boolean
  onOpen: () => void
  onSaveTitle: (title: string) => void
  onDragStart: () => void
  onDragOver: () => void
  onDrop: () => void
}) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(task.title)
  const skip = useRef(false)
  const dragged = useRef(false)
  const areaRef = useRef<HTMLTextAreaElement>(null)
  const t = useT()
  const polls = Object.values(task.polls)
  const total = polls.length
  const answered = polls.filter((poll) => poll.answer != null).length
  const lev = task.complexity
  const levClass = lev == null ? '' : lev <= 3 ? 'lev-low' : lev <= 6 ? 'lev-mid' : 'lev-high'
  const classes = ['card', editing ? 'editing' : '', dragging ? 'dragging' : '', dropBefore ? 'drop-before' : ''].filter(Boolean).join(' ')

  useEffect(() => {
    if (!editing) setDraft(task.title)
  }, [task.title, editing])

  useEffect(() => {
    if (!editing || !areaRef.current) return
    const area = areaRef.current
    fit(area)
    area.focus()
    area.select()
  }, [editing])

  function commit(): void {
    if (skip.current) {
      skip.current = false
      return
    }
    const next = draft.trim()
    setEditing(false)
    if (next && next !== task.title) onSaveTitle(next)
  }

  return (
    <article
      className={classes}
      draggable={!editing}
      onDragStart={(event) => {
        dragged.current = true
        event.dataTransfer.effectAllowed = 'move'
        event.dataTransfer.setData('text/plain', task.id)
        onDragStart()
      }}
      onDragEnd={() => {
        window.setTimeout(() => {
          dragged.current = false
        }, 50)
      }}
      onDragOver={(event) => {
        if (event.dataTransfer.types.includes(COLUMN_DRAG)) return
        event.preventDefault()
        event.stopPropagation()
        onDragOver()
      }}
      onDrop={(event) => {
        if (event.dataTransfer.types.includes(COLUMN_DRAG)) return
        event.preventDefault()
        event.stopPropagation()
        onDrop()
      }}
    >
      {editing ? (
        <>
        <textarea
          ref={areaRef}
          className="card-title-edit"
          rows={1}
          spellCheck={false}
          aria-label={t('common.title')}
          value={draft}
          maxLength={TITLE_MAX}
          onChange={(event) => {
            setDraft(event.target.value)
            fit(event.target)
          }}
          onBlur={commit}
          onMouseDown={(event) => event.stopPropagation()}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              event.preventDefault()
              skip.current = true
              setDraft(task.title)
              setEditing(false)
            }
            if (event.key === 'Enter' && (event.ctrlKey || event.metaKey)) {
              event.preventDefault()
              event.currentTarget.blur()
            }
          }}
        />
        <TitleCounter length={draft.length} className="card-counter" />
        </>
      ) : (
        <div
          className="card-title"
          onClick={() => {
            if (dragged.current) return
            setEditing(true)
          }}
        >
          {task.title}
        </div>
      )}
      <div className="card-foot">
        <span className="card-meta">
          <span className="card-id">{task.id}</span>
          {lev != null && <span className={`card-lev ${levClass}`}>{lev}lev</span>}
          {total > 0 && (
            <em className={answered === total ? 'pending done' : 'pending'}>{questionsLabel(answered, total)}</em>
          )}
        </span>
        <button
          className="icon-btn"
          type="button"
          draggable={false}
          aria-label={t('board.openTask')}
          onMouseDown={(event) => {
            event.preventDefault()
            event.stopPropagation()
          }}
          onClick={(event) => {
            event.stopPropagation()
            onOpen()
          }}
        >
          <Pencil />
        </button>
      </div>
    </article>
  )
}

function fit(area: HTMLTextAreaElement): void {
  area.style.height = 'auto'
  area.style.height = `${area.scrollHeight}px`
}

function AddTask({ onCreate }: { onCreate: (title: string) => void }) {
  const [open, setOpen] = useState(false)
  const [title, setTitle] = useState('')
  const lock = useRef(false)
  const t = useT()

  function finish(create: boolean): void {
    if (lock.current) return
    lock.current = true
    const value = title.trim()
    setOpen(false)
    setTitle('')
    if (create && value) onCreate(value)
  }

  if (!open) {
    return (
      <button className="add" type="button" onClick={() => { lock.current = false; setOpen(true) }}>
        {t('board.addTask')}
      </button>
    )
  }

  return (
    <form
      className="card composer"
      onSubmit={(event) => {
        event.preventDefault()
        finish(true)
      }}
    >
      <input
        autoFocus
        value={title}
        spellCheck={false}
        placeholder={t('common.title')}
        aria-label={t('board.taskTitle')}
        maxLength={TITLE_MAX}
        onChange={(event) => setTitle(event.target.value)}
        onBlur={() => finish(true)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            lock.current = true
            setTitle('')
            setOpen(false)
          }
        }}
      />
      <TitleCounter length={title.length} />
    </form>
  )
}
