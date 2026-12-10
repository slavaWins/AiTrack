import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { TITLE_MAX } from '../../../shared/types'
import type { Poll, StatusConfig, StatusId, Task } from '../../../shared/types'
import { aiPrompt, fullDate } from './format'
import { errorText } from '../../../shared/i18n'
import { CloseIcon } from './icons'
import { useT } from './i18n'
import { TitleCounter } from './TitleCounter'

interface TaskPanelProps {
  task: Task
  projectPath: string
  statuses: Record<string, StatusConfig>
  onClose: () => void
  onUpdate: (patch: { title?: string; description?: string }) => Promise<void>
  onMove: (to: StatusId) => Promise<void>
  onAnswer: (key: string, answer: boolean | string | null) => Promise<void>
  onDelete: () => Promise<void>
  onCopy: (text: string) => Promise<void>
}

export function TaskPanel({ task, projectPath, statuses, onClose, onUpdate, onMove, onAnswer, onDelete, onCopy }: TaskPanelProps) {
  const [title, setTitle] = useState(task.title)
  const [description, setDescription] = useState(task.description)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [copied, setCopied] = useState<'ai' | 'path' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const titleFocused = useRef(false)
  const descriptionFocused = useRef(false)
  const titleRef = useRef<HTMLTextAreaElement>(null)
  const descRef = useRef<HTMLTextAreaElement>(null)
  const t = useT()

  useEffect(() => {
    if (!titleFocused.current) setTitle(task.title)
  }, [task.title])

  useEffect(() => {
    if (!descriptionFocused.current) setDescription(task.description)
  }, [task.description])

  useLayoutEffect(() => grow(titleRef.current), [title])
  useLayoutEffect(() => grow(descRef.current, 96), [description])

  useEffect(() => {
    if (!copied) return
    const timer = window.setTimeout(() => setCopied(null), 1600)
    return () => window.clearTimeout(timer)
  }, [copied])

  async function flush(): Promise<void> {
    const patch: { title?: string; description?: string } = {}
    const nextTitle = title.replace(/\s*\n\s*/g, ' ').trim()
    if (nextTitle && nextTitle !== task.title) patch.title = nextTitle
    if (description !== task.description) patch.description = description
    if (patch.title !== undefined || patch.description !== undefined) await onUpdate(patch)
  }

  async function run(action: () => Promise<void>): Promise<void> {
    try {
      setError(null)
      await action()
    } catch (reason) {
      setError(errorText(reason, 'task.saveFailed'))
    }
  }

  async function close(): Promise<void> {
    try {
      await flush()
      onClose()
    } catch (reason) {
      setError(errorText(reason, 'task.saveFailed'))
    }
  }

  const closeRef = useRef(close)
  closeRef.current = close
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented) return
      event.preventDefault()
      ;(document.activeElement as HTMLElement | null)?.blur()
      void closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const polls = Object.entries(task.polls)
  const answered = polls.filter(([, poll]) => poll.answer != null && poll.answer !== '').length
  const created = fullDate(task.createdAt)
  const updated = task.updatedAt ? fullDate(task.updatedAt) : ''
  const lev = task.complexity
  const levTone = lev == null ? '' : lev <= 3 ? 'low' : lev <= 6 ? 'mid' : 'high'
  const current = statuses[task.status]
  const filePath = task.file || `.aitrack/tasks/${task.id}.json`

  return (
    <div className="tm-scrim" onMouseDown={() => void close()}>
      <div className="tm" role="dialog" aria-label={t('task.dialog', { id: task.id })} onMouseDown={(event) => event.stopPropagation()}>
        <header className="tm-head">
          <span className="tm-id">{task.id}</span>
          {current && (
            <span className="tm-crumb" data-kind={current.kind}>
              <i />
              {current.title}
            </span>
          )}
          <span className="tm-spacer" />
          <button
            className={copied === 'ai' ? 'tm-btn primary done' : 'tm-btn primary'}
            type="button"
            title={t('task.copyForAiHint')}
            onClick={() => void run(async () => {
              await flush()
              await onCopy(aiPrompt(projectPath, filePath, task.id, current ? `${current.title} (${task.status}, kind: ${current.kind})` : task.status, title.trim() || task.title))
              setCopied('ai')
            })}
          >
            {copied === 'ai' ? <CheckIcon /> : <SparkIcon />}
            {copied === 'ai' ? t('task.copied') : t('task.copyForAi')}
          </button>
          <button className="tm-icon" type="button" aria-label={t('common.close')} title={t('task.closeEsc')} onClick={() => void close()}>
            <CloseIcon />
          </button>
        </header>

        <div className="tm-grid">
          <main className="tm-main">
            <textarea
              ref={titleRef}
              className="tm-title"
              value={title}
              rows={1}
              spellCheck={false}
              aria-label={t('common.title')}
              placeholder={t('task.titlePlaceholder')}
              maxLength={TITLE_MAX}
              onFocus={() => {
                titleFocused.current = true
              }}
              onBlur={() => {
                titleFocused.current = false
                void run(flush)
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.preventDefault()
                  event.currentTarget.blur()
                }
              }}
              onChange={(event) => setTitle(event.target.value)}
            />
            <TitleCounter length={title.length} className="tm-counter" />

            <section className="tm-section">
              <div className="tm-label">{t('task.description')}</div>
              <textarea
                ref={descRef}
                className="tm-desc"
                value={description}
                spellCheck={false}
                placeholder={t('task.descriptionPlaceholder')}
                onFocus={() => {
                  descriptionFocused.current = true
                }}
                onBlur={() => {
                  descriptionFocused.current = false
                  void run(flush)
                }}
                onChange={(event) => setDescription(event.target.value)}
              />
            </section>

            <section className="tm-section">
              <div className="tm-label">
                {t('task.questions')}
                {polls.length > 0 && (
                  <span className={answered === polls.length ? 'tm-progress done' : 'tm-progress'}>
                    <span className="tm-progress-bar">
                      <span style={{ width: `${(answered / polls.length) * 100}%` }} />
                    </span>
                    {t('task.progress', { a: answered, n: polls.length })}
                  </span>
                )}
              </div>
              {polls.length === 0 ? (
                <div className="tm-empty">
                  <SparkIcon />
                  <div>
                    <strong>{t('task.noQuestionsTitle')}</strong>
                    <span>{t('task.noQuestionsText')}</span>
                  </div>
                </div>
              ) : (
                <div className="tm-polls">
                  {polls.map(([key, poll], index) => (
                    <PollEditor key={key} index={index + 1} pollKey={key} poll={poll} onAnswer={(answer) => run(() => onAnswer(key, answer))} />
                  ))}
                </div>
              )}
            </section>
            {error && <div className="form-error">{error}</div>}
          </main>

          <aside className="tm-side">
            <div className="tm-field">
              <div className="tm-label">{t('task.status')}</div>
              <div className="tm-statuses">
                {Object.entries(statuses).map(([status, config]) => (
                  <button
                    key={status}
                    type="button"
                    data-kind={config.kind}
                    className={task.status === status ? 'tm-status on' : 'tm-status'}
                    onClick={() => void run(async () => {
                      await flush()
                      if (status !== task.status) await onMove(status)
                    })}
                  >
                    <i />
                    <span>{config.title}</span>
                    {task.status === status && <CheckIcon />}
                  </button>
                ))}
              </div>
            </div>

            <div className="tm-field">
              <div className="tm-label">{t('task.complexity')}</div>
              {lev == null ? (
                <div className="tm-muted">{t('task.notRated')}</div>
              ) : (
                <div className={`tm-lev ${levTone}`}>
                  <div className="tm-lev-top">
                    <strong>{lev}</strong>
                    <span>/ 10</span>
                  </div>
                  <div className="tm-lev-bar">
                    {Array.from({ length: 10 }, (_, i) => (
                      <span key={i} className={i < lev ? 'on' : ''} />
                    ))}
                  </div>
                  {task.complexityReason && <p>{task.complexityReason}</p>}
                </div>
              )}
            </div>

            <div className="tm-field">
              <div className="tm-label">{t('task.file')}</div>
              <button
                className="tm-path"
                type="button"
                title={t('task.copyPath')}
                onClick={() => void run(async () => {
                  await onCopy(filePath)
                  setCopied('path')
                })}
              >
                <span>{filePath}</span>
                {copied === 'path' ? <CheckIcon /> : <CopyIcon />}
              </button>
            </div>

            {(created || updated) && (
              <div className="tm-field tm-dates">
                {created && (
                  <div>
                    <span>{t('task.created')}</span>
                    {created}
                  </div>
                )}
                {updated && updated !== created && (
                  <div>
                    <span>{t('task.updated')}</span>
                    {updated}
                  </div>
                )}
              </div>
            )}

            <div className="tm-side-foot">
              {confirmDelete ? (
                <div className="tm-confirm">
                  <span>{t('task.deleteConfirm')}</span>
                  <div>
                    <button className="tm-btn" type="button" onClick={() => setConfirmDelete(false)}>{t('common.cancel')}</button>
                    <button className="tm-btn danger-solid" type="button" onClick={() => void run(onDelete)}>{t('common.delete')}</button>
                  </div>
                </div>
              ) : (
                <button className="tm-btn danger" type="button" onClick={() => setConfirmDelete(true)}>
                  <TrashIcon />
                  {t('task.delete')}
                </button>
              )}
            </div>
          </aside>
        </div>
      </div>
    </div>
  )
}

function grow(el: HTMLTextAreaElement | null, min = 0): void {
  if (!el) return
  el.style.height = 'auto'
  el.style.height = `${Math.max(el.scrollHeight, min)}px`
}

function PollEditor({
  index,
  pollKey,
  poll,
  onAnswer
}: {
  index: number
  pollKey: string
  poll: Poll
  onAnswer: (answer: boolean | string | null) => Promise<void>
}) {
  const done = poll.answer != null && poll.answer !== ''
  const options = poll.options ?? []
  const t = useT()
  return (
    <div className={done ? 'tm-poll done' : 'tm-poll'}>
      <div className="tm-poll-head">
        <span className="tm-poll-num">{done ? <CheckIcon /> : index}</span>
        <div className="tm-poll-text">
          <div className="tm-poll-q">{poll.question || pollKey}</div>
          {poll.hint && <div className="tm-poll-hint">{poll.hint}</div>}
        </div>
      </div>
      <div className="tm-poll-body">
        {poll.type === 'bool' ? (
          <div className="tm-seg" role="radiogroup">
            <button
              type="button"
              role="radio"
              className={poll.answer === true ? 'on yes' : ''}
              aria-checked={poll.answer === true}
              onClick={() => void onAnswer(poll.answer === true ? null : true)}
            >
              {t('task.yes')}
            </button>
            <button
              type="button"
              role="radio"
              className={poll.answer === false ? 'on no' : ''}
              aria-checked={poll.answer === false}
              onClick={() => void onAnswer(poll.answer === false ? null : false)}
            >
              {t('task.no')}
            </button>
          </div>
        ) : (
          <StringAnswer value={poll.answer == null ? '' : String(poll.answer)} options={options} onCommit={(text) => onAnswer(text === '' ? null : text)} />
        )}
      </div>
    </div>
  )
}

function StringAnswer({ value, options, onCommit }: { value: string; options: string[]; onCommit: (text: string) => Promise<void> }) {
  const [text, setText] = useState(value)
  const focused = useRef(false)
  const ref = useRef<HTMLTextAreaElement>(null)
  const t = useT()

  useEffect(() => {
    if (!focused.current) setText(value)
  }, [value])

  useLayoutEffect(() => grow(ref.current), [text])

  const custom = options.length > 0 && text !== '' && !options.includes(text)

  return (
    <>
      {options.length > 0 && (
        <div className="tm-options" role="radiogroup">
          {options.map((option) => (
            <button
              key={option}
              type="button"
              role="radio"
              className={text === option ? 'tm-option on' : 'tm-option'}
              aria-checked={text === option}
              onClick={() => {
                const next = text === option ? '' : option
                setText(next)
                void onCommit(next)
              }}
            >
              <i />
              <span>{option}</span>
            </button>
          ))}
        </div>
      )}
      <textarea
        ref={ref}
        className={custom ? 'tm-answer on' : 'tm-answer'}
        rows={1}
        spellCheck={false}
        placeholder={options.length > 0 ? t('task.ownAnswer') : t('task.answer')}
        value={options.includes(text) ? '' : text}
        onFocus={() => {
          focused.current = true
        }}
        onBlur={() => {
          focused.current = false
          if (text !== value) void onCommit(text)
        }}
        onKeyDown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault()
            event.currentTarget.blur()
          }
        }}
        onChange={(event) => setText(event.target.value)}
      />
    </>
  )
}

function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M5 12.5 10 17.5 19 7" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}

function SparkIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        d="M12 3.5c.5 3.9 2.6 6 6.5 6.5-3.9.5-6 2.6-6.5 6.5-.5-3.9-2.6-6-6.5-6.5 3.9-.5 6-2.6 6.5-6.5Z"
        fill="currentColor"
      />
      <path d="M18.5 15.5c.2 1.6 1 2.4 2.5 2.5-1.5.2-2.3 1-2.5 2.5-.2-1.5-1-2.3-2.5-2.5 1.5-.1 2.3-.9 2.5-2.5Z" fill="currentColor" opacity=".7" />
    </svg>
  )
}

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <rect x="8.5" y="8.5" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="1.7" />
      <path d="M15.5 8.5V6a1.5 1.5 0 0 0-1.5-1.5H6A1.5 1.5 0 0 0 4.5 6v8A1.5 1.5 0 0 0 6 15.5h2.5" stroke="currentColor" strokeWidth="1.7" />
    </svg>
  )
}

function TrashIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path d="M4.5 7h15M9.5 7V5.2c0-.4.3-.7.7-.7h3.6c.4 0 .7.3.7.7V7M6.5 7l.8 11.6c.1.8.7 1.4 1.5 1.4h6.4c.8 0 1.4-.6 1.5-1.4L17.5 7" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
