import { useEffect, useRef, useState, type DragEvent as ReactDragEvent } from 'react'
import { errorText } from '../../../shared/i18n'
import { KIND_LABELS, STATUS_KINDS, kindDescription, type ProjectState, type StatusConfig, type StatusKind } from '../../../shared/types'
import { CloseIcon } from './icons'
import { useT } from './i18n'

const STATUS_DRAG = 'application/x-aitrack-status'

interface StatusSettingsProps {
  state: ProjectState
  onClose: () => void
}

export function StatusSettings({ state, onClose }: StatusSettingsProps) {
  const [error, setError] = useState<string | null>(null)
  const [colDragId, setColDragId] = useState<string | null>(null)
  const [drop, setDrop] = useState<{ beforeId: string | null } | null>(null)
  const dragging = useRef<string | null>(null)
  const dropRef = useRef<{ beforeId: string | null } | null>(null)
  const entries = Object.entries(state.statuses)
  const t = useT()

  function targetBefore(id: string, event: ReactDragEvent<HTMLElement>): string | null {
    const rect = event.currentTarget.getBoundingClientRect()
    const index = entries.findIndex(([entryId]) => entryId === id)
    if (event.clientY < rect.top + rect.height / 2) return id
    return entries[index + 1]?.[0] ?? null
  }

  function commitDrop(active: string, beforeId: string | null): void {
    if (beforeId === active) return
    void run(() => window.aitrack.moveStatus(active, beforeId))
  }

  function endDrag(): void {
    dragging.current = null
    dropRef.current = null
    setColDragId(null)
    setDrop(null)
  }

  function endDragAndCommit(active: string, beforeId: string | null): void {
    endDrag()
    commitDrop(active, beforeId)
  }

  async function run(action: () => Promise<unknown>): Promise<boolean> {
    try {
      setError(null)
      await action()
      return true
    } catch (reason) {
      setError(errorText(reason))
      return false
    }
  }

  return (
    <>
      <div className="scrim" onMouseDown={onClose} />
      <section className="status-dialog" role="dialog" aria-label={t('status.dialog')}>
        <div className="panel-top">
          <h2>{t('status.dialog')}</h2>
          <button className="icon-btn" type="button" aria-label={t('common.close')} onClick={onClose}>
            <CloseIcon />
          </button>
        </div>
        <div className="panel-body">
          <p className="status-hint">
            {t('status.hint1')} {t('status.hint2')}
          </p>
          {error && <div className="status-error">{error}</div>}
          {entries.map(([id, config], index) => (
            <StatusRow
              key={id}
              id={id}
              config={config}
              canDelete={entries.length > 1 && (state.columns[id]?.length ?? 0) === 0}
              dragging={colDragId === id}
              dropTarget={drop !== null && (drop.beforeId === id || (drop.beforeId === null && index === entries.length - 1))}
              onDragStart={() => {
                dragging.current = id
                dropRef.current = null
                setColDragId(id)
                setDrop(null)
              }}
              onDragEnd={() => {
                const active = dragging.current
                const target = dropRef.current
                endDrag()
                if (active && target) commitDrop(active, target.beforeId)
              }}
              onDragOver={(event) => {
                if (!dragging.current || dragging.current === id) return
                event.preventDefault()
                const beforeId = targetBefore(id, event)
                dropRef.current = { beforeId }
                setDrop({ beforeId })
              }}
              onDrop={(event) => {
                const active = event.dataTransfer.getData(STATUS_DRAG) || dragging.current
                if (!active) return
                event.preventDefault()
                endDragAndCommit(active, targetBefore(id, event))
              }}
              onPatch={(patch) => run(() => window.aitrack.updateStatus(id, patch)).then(() => undefined)}
              onDelete={() => run(() => window.aitrack.deleteStatus(id)).then(() => undefined)}
            />
          ))}
          <AddStatus onAdd={(draft) => run(() => window.aitrack.addStatus(draft))} />
        </div>
      </section>
    </>
  )
}

function StatusRow({
  id,
  config,
  canDelete,
  dragging,
  dropTarget,
  onDragStart,
  onDragEnd,
  onDragOver,
  onDrop,
  onPatch,
  onDelete
}: {
  id: string
  config: StatusConfig
  canDelete: boolean
  dragging: boolean
  dropTarget: boolean
  onDragStart: () => void
  onDragEnd: () => void
  onDragOver: (event: ReactDragEvent<HTMLElement>) => void
  onDrop: (event: ReactDragEvent<HTMLElement>) => void
  onPatch: (patch: { title?: string; kind?: StatusKind; description?: string }) => Promise<void>
  onDelete: () => Promise<void>
}) {
  const [title, setTitle] = useState(config.title)
  const [description, setDescription] = useState(config.description)
  const t = useT()

  useEffect(() => setTitle(config.title), [config.title])
  useEffect(() => setDescription(config.description), [config.description])

  const classes = ['status-card', dragging ? 'dragging' : '', dropTarget ? 'drop-target' : ''].filter(Boolean).join(' ')

  return (
    <div
      className={classes}
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes(STATUS_DRAG)) return
        onDragOver(event)
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes(STATUS_DRAG)) return
        onDrop(event)
      }}
    >
      <div className="status-card-top">
        <span
          className="drag-handle"
          draggable
          title={t('status.dragRow')}
          onDragStart={(event) => {
            event.dataTransfer.effectAllowed = 'move'
            event.dataTransfer.setData(STATUS_DRAG, id)
            event.dataTransfer.setData('text/plain', id)
            onDragStart()
          }}
          onDragEnd={onDragEnd}
        >
          ⠿
        </span>
        <span className="status-id">{id}</span>
        <input
          aria-label={t('status.titleOf', { id })}
          value={title}
          spellCheck={false}
          onChange={(event) => setTitle(event.target.value)}
          onBlur={() => {
            const next = title.trim()
            if (next && next !== config.title) void onPatch({ title: next })
            else setTitle(config.title)
          }}
        />
        <select
          aria-label={t('status.kindOf', { id })}
          value={config.kind}
          onChange={(event) => void onPatch({ kind: event.target.value as StatusKind })}
        >
          {STATUS_KINDS.map((kind) => (
            <option key={kind} value={kind}>
              {KIND_LABELS[kind]}
            </option>
          ))}
        </select>
        <button className="btn danger" type="button" disabled={!canDelete} title={canDelete ? t('status.deleteHint') : t('status.moveTasksFirst')} onClick={() => void onDelete()}>
          {t('common.delete')}
        </button>
      </div>
      <textarea
        aria-label={t('status.descriptionOf', { id })}
        value={description}
        spellCheck={false}
        onChange={(event) => setDescription(event.target.value)}
        onBlur={() => {
          if (description !== config.description) void onPatch({ description })
        }}
      />
    </div>
  )
}

function AddStatus({ onAdd }: { onAdd: (draft: { id: string; title: string; kind: StatusKind; description: string }) => Promise<boolean> }) {
  const [id, setId] = useState('')
  const [title, setTitle] = useState('')
  const [kind, setKind] = useState<StatusKind>('planing')
  const [description, setDescription] = useState('')
  const t = useT()

  return (
    <form
      className="status-add"
      onSubmit={(event) => {
        event.preventDefault()
        void onAdd({ id, title, kind, description }).then((ok) => {
          if (!ok) return
          setId('')
          setTitle('')
          setDescription('')
          setKind('planing')
        })
      }}
    >
      <div className="status-add-row">
        <input aria-label={t('status.newId')} placeholder={t('status.newIdPlaceholder')} value={id} spellCheck={false} onChange={(event) => setId(event.target.value)} />
        <input aria-label={t('status.newTitle')} placeholder={t('common.title')} value={title} spellCheck={false} onChange={(event) => setTitle(event.target.value)} />
        <select aria-label={t('status.newKind')} value={kind} onChange={(event) => setKind(event.target.value as StatusKind)}>
          {STATUS_KINDS.map((item) => (
            <option key={item} value={item}>
              {KIND_LABELS[item]}
            </option>
          ))}
        </select>
        <button className="btn" type="submit">
          {t('common.add')}
        </button>
      </div>
      <textarea
        aria-label={t('status.newDescription')}
        placeholder={kindDescription(kind)}
        value={description}
        spellCheck={false}
        onChange={(event) => setDescription(event.target.value)}
      />
      <p className="status-hint">{t('status.emptyDescription', { kind: KIND_LABELS[kind] })}</p>
    </form>
  )
}
