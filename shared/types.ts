import { t, type Lang } from './i18n'

export const STATUS_KINDS = ['idea', 'planing', 'inwork', 'closed', 'hidden'] as const

/** Максимальная длина названия задачи (символов). */
export const TITLE_MAX = 500

export type StatusKind = (typeof STATUS_KINDS)[number]

export type StatusId = string

export const KIND_LABELS: Record<StatusKind, string> = {
  idea: 'Idea',
  planing: 'Planing',
  inwork: 'InWork',
  closed: 'Closed',
  hidden: 'Hidden'
}

/** Задачи колонок этих типов лежат в archive/, ИИ их не читает. */
export function isShelved(kind: StatusKind): boolean {
  return kind === 'closed' || kind === 'hidden'
}

export interface StatusConfig {
  title: string
  kind: StatusKind
  description: string
  order: number
}

/** Колонки новой доски. id совпадает с kind. */
export const DEFAULT_STATUS_ORDER = ['idea', 'planing', 'inwork', 'closed'] as const

export function kindTitle(kind: StatusKind, lang?: Lang): string {
  return t(`kind.${kind}.title`, undefined, lang)
}

export function kindDescription(kind: StatusKind, lang?: Lang): string {
  return t(`kind.${kind}.description`, undefined, lang)
}

export function presetStatus(kind: StatusKind, order: number, lang?: Lang): StatusConfig {
  return { title: kindTitle(kind, lang), kind, description: kindDescription(kind, lang), order }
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
