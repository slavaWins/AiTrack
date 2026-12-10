import { useEffect, useRef, useState } from 'react'
import type { Poll, StatusConfig, StatusId, Task } from '../../../shared/types'
import { aiPrompt, fullDate } from './format'
import { CloseIcon } from './icons'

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
  const [copied, setCopied] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const titleFocused = useRef(false)
  const descriptionFocused = useRef(false)

  useEffect(() => {
    if (!titleFocused.current) setTitle(task.title)
  }, [task.title])

  useEffect(() => {
    if (!descriptionFocused.current) setDescription(task.description)
  }, [task.description])

  async function flush(): Promise<void> {
    const patch: { title?: string; description?: string } = {}
    const nextTitle = title.trim()
    if (nextTitle && nextTitle !== task.title) patch.title = nextTitle
    if (description !== task.description) patch.description = description
    if (patch.title !== undefined || patch.description !== undefined) await onUpdate(patch)
  }

  async function run(action: () => Promise<void>): Promise<void> {
    try {
      setError(null)
      await action()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не получилось сохранить')
    }
  }

  async function close(): Promise<void> {
    try {
      await flush()
      onClose()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Не получилось сохранить')
    }
  }

  const polls = Object.entries(task.polls)
  const created = fullDate(task.createdAt)
  const lev = task.complexity
  const levClass = lev == null ? '' : lev <= 3 ? 'lev-low' : lev <= 6 ? 'lev-mid' : 'lev-high'

  return (
    <>
      <div className="scrim" onMouseDown={() => void close()} />
      <aside className="panel" role="dialog" aria-label="Задача">
        <div className="panel-top">
          <div className="status-pills">
            {Object.entries(statuses).map(([status, config]) => (
              <button
                key={status}
                type="button"
                data-kind={config.kind}
                className={task.status === status ? 'pill on' : 'pill'}
                onClick={() => void run(async () => {
                  await flush()
                  if (status !== task.status) await onMove(status)
                })}
              >
                {config.title}
              </button>
            ))}
          </div>
          <button className="icon-btn" type="button" aria-label="Закрыть" onClick={() => void close()}>
            <CloseIcon />
          </button>
        </div>
        <div className="panel-body">
          <input
            className="title-input"
            value={title}
            spellCheck={false}
            aria-label="Название"
            onFocus={() => {
              titleFocused.current = true
            }}
            onBlur={() => {
              titleFocused.current = false
              void run(flush)
            }}
            onChange={(event) => setTitle(event.target.value)}
          />
          <div className="task-file">
            .aitrack/tasks/{task.status}/{task.id}.json
            {created ? ` · ${created}` : ''}
          </div>
          {(lev != null || task.complexityReason) && (
            <div className="task-lev">
              {lev != null && <span className={`card-lev ${levClass}`}>{lev}lev</span>}
              {task.complexityReason && <span className="task-lev-reason">{task.complexityReason}</span>}
            </div>
          )}
          <div className="section-label">Описание</div>
          <textarea
            className="desc"
            value={description}
            spellCheck={false}
            rows={4}
            placeholder="Дополнительное описание"
            onFocus={() => {
              descriptionFocused.current = true
            }}
            onBlur={() => {
              descriptionFocused.current = false
              void run(flush)
            }}
            onChange={(event) => setDescription(event.target.value)}
          />
          <div className="section-label">Вопросы</div>
          {polls.length === 0 ? (
            <p className="empty-polls">Пока пусто. ИИ дописывает их в polls этой задачи, когда нужно что-то уточнить.</p>
          ) : (
            polls.map(([key, poll]) => <PollEditor key={key} pollKey={key} poll={poll} onAnswer={(answer) => run(() => onAnswer(key, answer))} />)
          )}
          {error && <div className="form-error">{error}</div>}
        </div>
        <div className="panel-foot">
          <button
            className={confirmDelete ? 'btn danger hot' : 'btn danger'}
            type="button"
            onClick={() => {
              if (!confirmDelete) {
                setConfirmDelete(true)
                return
              }
              void run(onDelete)
            }}
          >
            {confirmDelete ? 'Точно удалить' : 'Удалить'}
          </button>
          <button
            className="btn"
            type="button"
            onClick={() => void run(async () => {
              await onCopy(aiPrompt(projectPath, task.status, task.id, title.trim() || task.title))
              setCopied(true)
            })}
          >
            {copied ? 'Скопировано' : 'Скопировать для ИИ'}
          </button>
        </div>
      </aside>
    </>
  )
}

function PollEditor({
  pollKey,
  poll,
  onAnswer
}: {
  pollKey: string
  poll: Poll
  onAnswer: (answer: boolean | string | null) => Promise<void>
}) {
  const unanswered = poll.answer == null
  const options = poll.options ?? []
  return (
    <div className={unanswered ? 'poll open' : 'poll'}>
      <div className="poll-type">
        {poll.type === 'bool' ? 'да / нет' : options.length > 0 ? 'выберите готовый ответ' : 'текст или число'}
      </div>
      <div className="poll-q">{poll.question || pollKey}</div>
      {poll.hint && <div className="poll-hint">{poll.hint}</div>}
      {poll.type === 'bool' ? (
        <div className="choices">
          <button type="button" className={poll.answer === true ? 'choice on-yes' : 'choice'} aria-pressed={poll.answer === true} onClick={() => void onAnswer(poll.answer === true ? null : true)}>
            Да
          </button>
          <button type="button" className={poll.answer === false ? 'choice on-no' : 'choice'} aria-pressed={poll.answer === false} onClick={() => void onAnswer(poll.answer === false ? null : false)}>
            Нет
          </button>
        </div>
      ) : (
        <StringAnswer
          value={poll.answer == null ? '' : String(poll.answer)}
          options={options}
          onCommit={(text) => onAnswer(text === '' ? null : text)}
        />
      )}
    </div>
  )
}

function StringAnswer({ value, options, onCommit }: { value: string; options: string[]; onCommit: (text: string) => Promise<void> }) {
  const [text, setText] = useState(value)
  const focused = useRef(false)

  useEffect(() => {
    if (!focused.current) setText(value)
  }, [value])

  return (
    <>
      {options.length > 0 && (
        <div className="choices">
          {options.map((option) => (
            <button
              key={option}
              type="button"
              className={text === option ? 'choice on' : 'choice'}
              aria-pressed={text === option}
              onClick={() => {
                const next = text === option ? '' : option
                setText(next)
                void onCommit(next)
              }}
            >
              {option}
            </button>
          ))}
        </div>
      )}
      <textarea
        className="answer"
        rows={2}
        spellCheck={false}
        placeholder={options.length > 0 ? 'Свой ответ' : 'Ответ'}
        value={text}
        onFocus={() => {
          focused.current = true
        }}
        onBlur={() => {
          focused.current = false
          if (text !== value) void onCommit(text)
        }}
        onChange={(event) => setText(event.target.value)}
      />
    </>
  )
}
