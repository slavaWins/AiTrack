export const STATUS_KINDS = ['idea', 'planing', 'inwork', 'closed'] as const

export type StatusKind = (typeof STATUS_KINDS)[number]

export type StatusId = string

export const KIND_LABELS: Record<StatusKind, string> = {
  idea: 'Idea',
  planing: 'Planing',
  inwork: 'InWork',
  closed: 'Closed'
}

export interface StatusConfig {
  title: string
  kind: StatusKind
  description: string
  order: number
}

export const DEFAULT_STATUS_ORDER = ['idea', 'planing', 'inwork', 'closed'] as const

export const DEFAULT_STATUSES: Record<(typeof DEFAULT_STATUS_ORDER)[number], StatusConfig> = {
  idea: {
    title: 'Идея',
    kind: 'idea',
    description: 'Новая мысль. Не реализовывать и не расписывать план. Один вопрос можно задать, только если без него непонятно, о чём речь.',
    order: 0
  },
  planing: {
    title: 'Планирование',
    kind: 'planing',
    description: 'Не делать задачу. Спланировать и задать вопросы в polls, если без ответа человека нельзя решить.',
    order: 1
  },
  inwork: {
    title: 'В работе',
    kind: 'inwork',
    description: 'Делать задачу. Вопросы задавать только если без них работу нельзя продолжить.',
    order: 2
  },
  closed: {
    title: 'Закрыто',
    kind: 'closed',
    description: 'Готово. Не открывать и не менять, пока человек сам не попросит.',
    order: 3
  }
}

export interface Poll {
  question: string
  type: 'bool' | 'string'
  answer: boolean | string | null
  hint?: string
  options?: string[]
}

export interface Task {
  id: string
  title: string
  description: string
  status: StatusId
  createdAt: string
  updatedAt?: string
  complexity?: number
  complexityReason?: string
  polls: Record<string, Poll>
  /** Путь от корня проекта: .aitrack/tasks/DEV-1.json или .aitrack/archive/DEV-1.json */
  file: string
}

export interface ProjectState {
  path: string
  name: string
  statuses: Record<string, StatusConfig>
  columns: Record<string, Task[]>
  fileErrors: Record<string, string>
}

export interface StateEvent {
  rev: number
  state: ProjectState | null
}

export interface RecentProject {
  path: string
  name: string
  openedAt: string
}

export interface MovePayload {
  id: string
  from: StatusId
  to: StatusId
  beforeId: string | null
}

export interface StatusPatch {
  title?: string
  kind?: StatusKind
  description?: string
}

export interface StatusDraft {
  id: string
  title: string
  kind: StatusKind
  description: string
}

export function isStatus(value: unknown): value is StatusId {
  return typeof value === 'string' && /^[a-z][a-z0-9_]{0,31}$/.test(value)
}

export function isKind(value: unknown): value is StatusKind {
  return typeof value === 'string' && (STATUS_KINDS as readonly string[]).includes(value)
}
