import { watch, type FSWatcher } from 'fs'
import { access, mkdir, readdir, readFile, rename, rmdir, stat, unlink, writeFile } from 'fs/promises'
import { basename, join, resolve } from 'path'
import {
  DEFAULT_STATUSES,
  DEFAULT_STATUS_ORDER,
  isKind,
  isStatus,
  type MovePayload,
  type Poll,
  type ProjectState,
  type StateEvent,
  type StatusConfig,
  type StatusDraft,
  type StatusId,
  type StatusKind,
  type StatusPatch,
  type Task
} from '../../shared/types'
import { AGENTS_MD } from './agentsTemplate'

type Raw = Record<string, unknown>

function samePath(a: string, b: string): boolean {
  const left = resolve(a)
  const right = resolve(b)
  return process.platform === 'win32' ? left.toLowerCase() === right.toLowerCase() : left === right
}

function stripBom(text: string): string {
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function defaultSettings(name: string): Raw {
  const statuses: Raw = {}
  for (const id of DEFAULT_STATUS_ORDER) statuses[id] = { ...DEFAULT_STATUSES[id] }
  return {
    name,
    prefix: 'DEV',
    nextNumber: 1,
    statuses
  }
}

function kindDescription(kind: StatusKind): string {
  return DEFAULT_STATUSES[kind].description
}

async function exists(file: string): Promise<boolean> {
  try {
    await access(file)
    return true
  } catch {
    return false
  }
}

async function atomicWrite(file: string, data: unknown): Promise<void> {
  const tmp = `${file}.${process.pid}.tmp`
  const json = JSON.stringify(data, null, 2) + '\n'
  await writeFile(tmp, json, 'utf8')
  try {
    await rename(tmp, file)
  } catch {
    await unlink(file).catch(() => undefined)
    try {
      await rename(tmp, file)
    } catch {
      await writeFile(file, json, 'utf8')
      await unlink(tmp).catch(() => undefined)
    }
  }
}

function pollsFromArray(arr: unknown[]): Raw {
  const out: Raw = Object.create(null)
  arr.forEach((item, index) => {
    if (!item || typeof item !== 'object' || Array.isArray(item)) return
    const src = item as Raw
    const key = typeof src.id === 'string' && src.id.trim() ? src.id : `q${index + 1}`
    out[key] = { ...src }
  })
  return out
}

function viewAnswer(type: Poll['type'], answer: unknown): boolean | string | null {
  if (answer == null) return null
  if (type === 'bool') {
    if (answer === true || answer === false) return answer
    if (answer === 'true' || answer === 'yes' || answer === 'да') return true
    if (answer === 'false' || answer === 'no' || answer === 'нет') return false
    return null
  }
  if (typeof answer === 'string') return answer
  if (typeof answer === 'number' && Number.isFinite(answer)) return String(answer)
  return null
}

function viewOptions(raw: unknown): string[] {
  if (!Array.isArray(raw)) return []
  const out: string[] = []
  for (const item of raw) {
    if (typeof item !== 'string') continue
    const value = item.trim()
    if (!value || out.includes(value)) continue
    out.push(value.slice(0, 500))
    if (out.length >= 12) break
  }
  return out
}

function viewPolls(raw: unknown): Record<string, Poll> {
  const source = Array.isArray(raw) ? pollsFromArray(raw) : raw
  if (!source || typeof source !== 'object') return {}
  const out: Record<string, Poll> = {}
  for (const [key, value] of Object.entries(source)) {
    if (key === '__proto__' || key === 'constructor' || key === 'prototype') continue
    if (!value || typeof value !== 'object' || Array.isArray(value)) continue
    const poll = value as Raw
    const type: Poll['type'] = poll.type === 'bool' ? 'bool' : 'string'
    const view: Poll = {
      question: typeof poll.question === 'string' && poll.question.trim() ? poll.question : key,
      type,
      answer: viewAnswer(type, poll.answer)
    }
    if (typeof poll.hint === 'string' && poll.hint.trim()) view.hint = poll.hint
    const options = viewOptions(poll.options)
    if (options.length > 0) view.options = options
    out[key] = view
  }
  return out
}

function viewComplexity(raw: unknown): number | undefined {
  if (typeof raw !== 'number' || !Number.isFinite(raw)) return undefined
  return Math.min(10, Math.max(1, Math.round(raw)))
}

function viewTask(raw: Raw): Task | null {
  if (typeof raw.id !== 'string' || !raw.id || typeof raw.status !== 'string' || !raw.status) return null
  const task: Task = {
    id: raw.id,
    title: typeof raw.title === 'string' && raw.title.trim() ? raw.title : 'Без названия',
    description: typeof raw.description === 'string' ? raw.description : '',
    status: raw.status,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date(0).toISOString(),
    polls: viewPolls(raw.polls),
    file: ''
  }
  if (typeof raw.updatedAt === 'string') task.updatedAt = raw.updatedAt
  const complexity = viewComplexity(raw.complexity)
  if (complexity !== undefined) task.complexity = complexity
  if (typeof raw.complexityReason === 'string' && raw.complexityReason.trim()) {
    task.complexityReason = raw.complexityReason.trim().slice(0, 500)
  }
  return task
}

const TASKS = 'tasks'
const ARCHIVE = 'archive'
const LAYOUT_VERSION = 2

type Place = typeof TASKS | typeof ARCHIVE

function stemOf(fileName: string): string {
  return fileName.replace(/\.json$/i, '')
}

function numberOf(id: string): number {
  const match = /-(\d+)$/.exec(id)
  return match ? Number(match[1]) : Number.MAX_SAFE_INTEGER
}

function byNumber(a: string, b: string): number {
  return numberOf(a) - numberOf(b) || a.localeCompare(b, undefined, { numeric: true })
}

async function readJsonObject(file: string): Promise<Raw> {
  const json: unknown = JSON.parse(stripBom(await readFile(file, 'utf8')))
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error('в корне нужен объект')
  return json as Raw
}

async function writeTextIfChanged(file: string, text: string): Promise<void> {
  const current = await readFile(file, 'utf8').catch(() => null)
  if (current === text) return
  await writeFile(file, text, 'utf8')
}

export async function ensureProject(root: string): Promise<void> {
  const dir = join(root, '.aitrack')
  await mkdir(join(dir, TASKS), { recursive: true })
  await mkdir(join(dir, ARCHIVE), { recursive: true })
  const settings = join(dir, 'settings.json')
  if (!(await exists(settings))) await atomicWrite(settings, defaultSettings(basename(root)))
  await writeTextIfChanged(join(dir, 'AGENTS.md'), AGENTS_MD)
}

interface StoredTask {
  place: Place
  fileName: string
  raw: Raw
  error: string | null
}

export class ProjectStore {
  private root: string | null = null
  private stored: StoredTask[] = []
  private settings: Raw = {}
  private settingsError: string | null = null
  private board: Record<string, string[]> = {}
  private extraErrors: Record<string, string> = {}
  private watchers: FSWatcher[] = []
  private timer: NodeJS.Timeout | null = null
  private queue: Promise<unknown> = Promise.resolve()
  private lastJson = ''
  private lastMsg: StateEvent = { rev: 0, state: null }

  constructor(private readonly onState: (event: StateEvent) => void) {}

  get message(): StateEvent {
    return this.lastMsg
  }

  get rootPath(): string | null {
    return this.root
  }

  open(root: string): Promise<ProjectState> {
    return this.run(async () => {
      const resolved = resolve(root)
      const info = await stat(resolved).catch(() => null)
      if (!info?.isDirectory()) throw new Error('Папка не найдена')
      await ensureProject(resolved)
      if (this.root && samePath(this.root, resolved)) {
        await this.reloadFromDisk()
        return this.view()
      }
      const prev = this.root
      if (this.root) await this.closeInner({ silent: true })
      try {
        this.root = resolved
        await this.reloadFromDisk()
        return this.view()
      } catch (error) {
        await this.closeInner({ silent: true })
        if (prev) {
          try {
            await ensureProject(prev)
            this.root = prev
            await this.reloadFromDisk()
          } catch {
            await this.closeInner()
          }
        } else {
          await this.closeInner()
        }
        throw error
      }
    })
  }

  close(): Promise<void> {
    return this.run(async () => {
      await this.closeInner()
    })
  }

  createTask(status: StatusId, title: string): Promise<void> {
    return this.run(async () => {
      this.assertOpen()
      if (!this.hasStatus(status)) throw new Error('Неизвестный статус')
      const clean = title.trim()
      if (!clean) throw new Error('Нужно название')
      const id = await this.allocateId()
      await atomicWrite(this.pathIn(this.placeFor(status), `${id}.json`), {
        id,
        title: clean.slice(0, 500),
        description: '',
        status,
        createdAt: new Date().toISOString(),
        polls: {}
      })
      this.board[status] = [...this.columnIds(status), id]
      await this.writeBoard()
      await this.reloadFromDisk()
    })
  }

  updateTask(_status: StatusId, id: string, patch: { title?: string; description?: string }): Promise<void> {
    return this.run(async () => {
      this.assertOpen()
      const task = this.taskOrThrow(id)
      await this.patchFields(task, (raw) => {
        let changed = false
        if (typeof patch.title === 'string') {
          const title = patch.title.trim().slice(0, 500)
          if (title && title !== raw.title) {
            raw.title = title
            changed = true
          }
        }
        if (typeof patch.description === 'string' && patch.description !== raw.description) {
          raw.description = patch.description.slice(0, 20000)
          changed = true
        }
        return changed
      })
      await this.reloadFromDisk()
    })
  }

  setPollAnswer(_status: StatusId, id: string, key: string, answer: boolean | string | null): Promise<void> {
    return this.run(async () => {
      this.assertOpen()
      if (!key || key === '__proto__' || key === 'constructor' || key === 'prototype') throw new Error('Опрос не найден')
      const task = this.taskOrThrow(id)
      await this.patchFields(task, (raw) => {
        if (Array.isArray(raw.polls)) raw.polls = pollsFromArray(raw.polls)
        if (!raw.polls || typeof raw.polls !== 'object') throw new Error('Опрос не найден')
        const polls = raw.polls as Raw
        const poll = polls[key]
        if (!poll || typeof poll !== 'object' || Array.isArray(poll)) throw new Error('Опрос не найден')
        const target = poll as Raw
        const type = target.type === 'bool' ? 'bool' : 'string'
        if (type === 'bool') {
          if (answer !== true && answer !== false && answer !== null) throw new Error('Нужен ответ да или нет')
          target.answer = answer
        } else if (answer === null || answer === '') {
          target.answer = null
        } else if (typeof answer === 'string') {
          target.answer = answer.slice(0, 10000)
        } else {
          throw new Error('Нужен текст')
        }
        target.type = type
        return true
      })
      await this.reloadFromDisk()
    })
  }

  deleteTask(_status: StatusId, id: string): Promise<void> {
    return this.run(async () => {
      this.assertOpen()
      const task = this.taskOrThrow(id)
      await unlink(this.locate(task))
      for (const status of Object.keys(this.board)) this.board[status] = this.board[status].filter((item) => item !== id)
      await this.writeBoard()
      await this.reloadFromDisk()
    })
  }

  moveTask(payload: MovePayload): Promise<void> {
    return this.run(async () => {
      this.assertOpen()
      if (!this.hasStatus(payload.from) || !this.hasStatus(payload.to)) throw new Error('Неизвестный статус')
      const moving = this.taskOrThrow(payload.id)
      if (moving.raw.status !== payload.from) throw new Error('Задача уже в другой колонке')
      if (payload.from !== payload.to) {
        await this.patchFields(moving, (raw) => {
          if (raw.status === payload.to) return false
          raw.status = payload.to
          return true
        })
      }
      for (const status of Object.keys(this.board)) {
        this.board[status] = this.board[status].filter((item) => item !== payload.id)
      }
      const target = this.columnIds(payload.to).filter((item) => item !== payload.id)
      let index = target.length
      if (payload.beforeId && payload.beforeId !== payload.id) {
        const before = target.indexOf(payload.beforeId)
        if (before >= 0) index = before
      }
      target.splice(index, 0, payload.id)
      this.board[payload.to] = target
      await this.writeBoard()
      await this.reloadFromDisk()
    })
  }

  updateStatus(status: StatusId, patch: StatusPatch): Promise<void> {
    return this.run(async () => {
      this.assertOpen()
      if (!isStatus(status) || !this.hasStatus(status)) throw new Error('Неизвестный статус')
      if (this.settingsError) throw new Error('settings.json повреждён. Исправьте файл.')
      this.settings = await this.readSettingsFile()
      this.normalizeSettings()
      const current = this.statusMap()[status] as Raw
      if (patch.title !== undefined) {
        const clean = patch.title.trim().slice(0, 80)
        if (!clean) throw new Error('Нужно название')
        current.title = clean
      }
      if (patch.kind !== undefined) {
        if (!isKind(patch.kind)) throw new Error('Неизвестный тип')
        current.kind = patch.kind
      }
      if (patch.description !== undefined) current.description = patch.description.trim().slice(0, 500)
      await this.writeSettings()
      await this.reloadFromDisk()
    })
  }

  moveStatus(status: StatusId, beforeId: StatusId | null): Promise<void> {
    return this.run(async () => {
      this.assertOpen()
      if (!isStatus(status) || !this.hasStatus(status)) throw new Error('Неизвестный статус')
      if (beforeId !== null && (!isStatus(beforeId) || !this.hasStatus(beforeId))) throw new Error('Неизвестный статус')
      if (this.settingsError) throw new Error('settings.json повреждён. Исправьте файл.')
      if (beforeId === status) return
      this.settings = await this.readSettingsFile()
      this.normalizeSettings()
      const ids = this.statusIds().filter((id) => id !== status)
      let index = ids.length
      if (beforeId) {
        const before = ids.indexOf(beforeId)
        if (before >= 0) index = before
      }
      ids.splice(index, 0, status)
      const map = this.statusMap()
      ids.forEach((id, position) => {
        ;(map[id] as Raw).order = position
      })
      await this.writeSettings()
      await this.reloadFromDisk()
    })
  }

  addStatus(draft: StatusDraft): Promise<void> {
    return this.run(async () => {
      this.assertOpen()
      if (this.settingsError) throw new Error('settings.json повреждён. Исправьте файл.')
      const id = draft.id.trim().toLowerCase()
      if (!isStatus(id)) throw new Error('Id: латиница с маленькой буквы, дальше цифры и _')
      if (id === TASKS || id === ARCHIVE) throw new Error('Это имя занято')
      this.settings = await this.readSettingsFile()
      this.normalizeSettings()
      if (this.hasStatus(id)) throw new Error('Такой статус уже есть')
      const title = draft.title.trim().slice(0, 80)
      if (!title) throw new Error('Нужно название')
      if (!isKind(draft.kind)) throw new Error('Неизвестный тип')
      const description = draft.description.trim().slice(0, 500) || kindDescription(draft.kind)
      this.statusMap()[id] = { title, kind: draft.kind, description, order: this.statusIds().length }
      await this.writeSettings()
      await this.reloadFromDisk()
    })
  }

  deleteStatus(status: StatusId): Promise<void> {
    return this.run(async () => {
      this.assertOpen()
      if (!isStatus(status) || !this.hasStatus(status)) throw new Error('Неизвестный статус')
      if (this.settingsError) throw new Error('settings.json повреждён. Исправьте файл.')
      if (this.statusIds().length <= 1) throw new Error('Последний статус удалить нельзя')
      if (this.ordered(status).length > 0) throw new Error('Сначала перенесите задачи из этого статуса')
      this.settings = await this.readSettingsFile()
      this.normalizeSettings()
      const map = this.statusMap()
      delete map[status]
      this.statusIds().forEach((id, index) => {
        ;(map[id] as Raw).order = index
      })
      delete this.board[status]
      await this.writeSettings()
      await this.writeBoard()
      await this.reloadFromDisk()
    })
  }

  private run<T>(fn: () => Promise<T>): Promise<T> {
    const job = this.queue.then(fn, fn)
    this.queue = job.then(
      () => undefined,
      () => undefined
    )
    return job
  }

  private assertOpen(): void {
    if (!this.root) throw new Error('Проект не открыт')
  }

  private trackDir(): string {
    if (!this.root) throw new Error('Проект не открыт')
    return join(this.root, '.aitrack')
  }

  private dirOf(place: Place): string {
    return join(this.trackDir(), place)
  }

  private pathIn(place: Place, fileName: string): string {
    return join(this.dirOf(place), fileName)
  }

  private locate(task: StoredTask): string {
    return this.pathIn(task.place, task.fileName)
  }

  private placeFor(status: string): Place {
    const entry = this.statusMap()[status]
    const kind = entry && typeof entry === 'object' ? (entry as Raw).kind : undefined
    return kind === 'closed' ? ARCHIVE : TASKS
  }

  private taskOrThrow(id: string): StoredTask {
    const task = this.stored.find((item) => item.raw.id === id || item.fileName === `${id}.json`)
    if (!task) throw new Error('Задача не найдена')
    if (task.error) throw new Error(`${task.fileName} повреждён. Исправьте файл, приложение его не перезаписывает.`)
    return task
  }

  private prefix(): string {
    const value = this.settings.prefix
    return typeof value === 'string' && /^[A-Za-z][A-Za-z0-9]*$/.test(value) ? value : 'DEV'
  }

  private nextNumberValue(): number {
    const value = this.settings.nextNumber
    return typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 1
  }

  private statusOrderOf(value: unknown): number {
    if (!value || typeof value !== 'object' || Array.isArray(value)) return 0
    const order = (value as Raw).order
    return typeof order === 'number' && Number.isInteger(order) ? order : 0
  }

  private statusMap(): Raw {
    const statuses = this.settings.statuses
    if (!statuses || typeof statuses !== 'object' || Array.isArray(statuses)) {
      const created: Raw = {}
      this.settings.statuses = created
      return created
    }
    return statuses as Raw
  }

  private statusIds(): string[] {
    return Object.entries(this.statusMap())
      .filter(([id]) => isStatus(id))
      .sort((a, b) => this.statusOrderOf(a[1]) - this.statusOrderOf(b[1]))
      .map(([id]) => id)
  }

  private hasStatus(status: string): boolean {
    return this.statusIds().includes(status)
  }

  private fallbackStatus(): string {
    return this.statusIds()[0] ?? 'idea'
  }

  private knownStatus(value: unknown): string {
    return typeof value === 'string' && this.hasStatus(value) ? value : this.fallbackStatus()
  }

  private preset(id: string): StatusConfig | undefined {
    if (id === 'idea' || id === 'planing' || id === 'inwork' || id === 'closed') return DEFAULT_STATUSES[id]
    return undefined
  }

  private normalizeSettings(): boolean {
    const source = this.settings.statuses
    if (!source || typeof source !== 'object' || Array.isArray(source)) {
      const statuses: Raw = {}
      for (const id of DEFAULT_STATUS_ORDER) statuses[id] = { ...DEFAULT_STATUSES[id] }
      this.settings.statuses = statuses
      return true
    }
    const entries: Array<{ id: string; entry: Raw; order: number }> = []
    let changed = false
    let nextFree = 0
    for (const [id, value] of Object.entries(source as Raw)) {
      if (!isStatus(id)) {
        changed = true
        continue
      }
      const entry = value && typeof value === 'object' && !Array.isArray(value) ? { ...(value as Raw) } : {}
      const preset = this.preset(id)
      const title = typeof entry.title === 'string' && entry.title.trim() ? entry.title.trim() : preset?.title ?? id
      const kind: StatusKind = isKind(entry.kind) ? entry.kind : preset?.kind ?? (isKind(id) ? id : 'idea')
      const description = typeof entry.description === 'string' ? entry.description : preset?.description ?? kindDescription(kind)
      const hasOrder = typeof entry.order === 'number' && Number.isInteger(entry.order) && entry.order >= 0
      const order = hasOrder ? (entry.order as number) : nextFree
      if (entry.title !== title || entry.kind !== kind || entry.description !== description || !hasOrder) changed = true
      nextFree = Math.max(nextFree, order + 1)
      entries.push({ id, entry: { ...entry, title, kind, description, order }, order })
    }
    if (entries.length === 0) {
      for (const id of DEFAULT_STATUS_ORDER) entries.push({ id, entry: { ...DEFAULT_STATUSES[id] }, order: DEFAULT_STATUSES[id].order })
      changed = true
    }
    entries.sort((a, b) => a.order - b.order)
    const next: Raw = {}
    entries.forEach((item, index) => {
      if (item.entry.order !== index) changed = true
      next[item.id] = { ...item.entry, order: index }
    })
    if (JSON.stringify(source) !== JSON.stringify(next)) changed = true
    this.settings.statuses = next
    return changed
  }

  private adoptStatus(id: string): boolean {
    if (!isStatus(id) || this.hasStatus(id) || id === TASKS || id === ARCHIVE) return false
    const preset = this.preset(id)
    const kind: StatusKind = preset?.kind ?? (isKind(id) ? id : 'idea')
    this.statusMap()[id] = {
      title: preset?.title ?? id,
      kind,
      description: preset?.description ?? kindDescription(kind),
      order: this.statusIds().length
    }
    return true
  }

  /** Задачи колонки в порядке board.json; кого там нет — в конец по номеру. */
  private ordered(status: StatusId): StoredTask[] {
    const tasks = this.stored.filter((task) => !task.error && task.raw.status === status)
    const listed = this.board[status] ?? []
    const rank = new Map(listed.map((id, index) => [id, index]))
    return tasks.sort((a, b) => {
      const ra = rank.get(stemOf(a.fileName))
      const rb = rank.get(stemOf(b.fileName))
      if (ra !== undefined && rb !== undefined) return ra - rb
      if (ra !== undefined) return -1
      if (rb !== undefined) return 1
      return byNumber(stemOf(a.fileName), stemOf(b.fileName))
    })
  }

  private columnIds(status: StatusId): string[] {
    return this.ordered(status).map((task) => stemOf(task.fileName))
  }

  private async listJson(dir: string): Promise<string[]> {
    const names = await readdir(dir).catch(() => [] as string[])
    return names.filter((name) => name.toLowerCase().endsWith('.json'))
  }

  private async allocateId(): Promise<string> {
    const prefix = this.prefix()
    const pattern = new RegExp(`^${escapeRegExp(prefix)}-(\\d+)\\.json$`, 'i')
    let max = this.nextNumberValue() - 1
    const names = [...(await this.listJson(this.dirOf(TASKS))), ...(await this.listJson(this.dirOf(ARCHIVE)))]
    for (const name of [...names, ...this.stored.map((task) => task.fileName)]) {
      const match = pattern.exec(name)
      if (match) max = Math.max(max, Number(match[1]))
    }
    const next = max + 1
    this.settings.prefix = prefix
    this.settings.nextNumber = next + 1
    await this.writeSettings()
    return `${prefix}-${next}`
  }

  private async closeInner(opts?: { silent?: boolean }): Promise<void> {
    for (const watcher of this.watchers) watcher.close()
    this.watchers = []
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    this.root = null
    this.stored = []
    this.settings = {}
    this.settingsError = null
    this.board = {}
    this.extraErrors = {}
    this.lastJson = ''
    if (!opts?.silent) {
      this.lastMsg = { rev: this.lastMsg.rev + 1, state: null }
      this.onState(this.lastMsg)
    }
  }

  private bindWatch(): void {
    if (this.watchers.length > 0) return
    for (const dir of [this.trackDir(), this.dirOf(TASKS), this.dirOf(ARCHIVE)]) {
      const watcher = watch(dir, (_event, filename) => {
        if (!this.root) return
        if (filename) {
          const name = filename.toString()
          if (name.endsWith('.tmp')) return
          if (!name.toLowerCase().endsWith('.json')) return
        }
        this.armReload()
      })
      watcher.on('error', () => undefined)
      this.watchers.push(watcher)
    }
  }

  private armReload(): void {
    if (this.timer) clearTimeout(this.timer)
    this.timer = setTimeout(() => {
      this.timer = null
      void this.run(() => this.reloadFromDisk()).catch((error) => {
        console.error(error)
      })
    }, 150)
  }

  private async reloadFromDisk(): Promise<void> {
    if (!this.root) return
    this.extraErrors = {}
    await mkdir(this.dirOf(TASKS), { recursive: true })
    await mkdir(this.dirOf(ARCHIVE), { recursive: true })
    await this.readSettings()
    let dirty = false
    if (!this.settingsError) dirty = this.normalizeSettings()
    await this.readBoard()
    if (!this.settingsError) {
      if (await this.migrateLegacyLists()) dirty = true
      if (await this.migrateStatusFolders()) dirty = true
    }
    await this.readTasks()
    if (!this.settingsError) {
      await this.normalizeTasks()
      if (dirty) await this.writeSettings()
      await this.syncNextNumber()
      await this.syncBoard()
    }
    await this.refreshAgents()
    await this.writeIndex()
    this.bindWatch()
    this.publish()
  }

  private async refreshAgents(): Promise<void> {
    await writeTextIfChanged(join(this.trackDir(), 'AGENTS.md'), AGENTS_MD)
  }

  // ---------- board.json ----------

  private async readBoard(): Promise<void> {
    this.board = {}
    let raw: Raw
    try {
      raw = await readJsonObject(join(this.trackDir(), 'board.json'))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
        this.extraErrors['board.json'] = 'board.json не читается — порядок карточек собран заново.'
      }
      return
    }
    const columns = raw.columns
    if (!columns || typeof columns !== 'object' || Array.isArray(columns)) return
    for (const [status, ids] of Object.entries(columns as Raw)) {
      if (!isStatus(status) || !Array.isArray(ids)) continue
      this.board[status] = ids.filter((id): id is string => typeof id === 'string')
    }
  }

  private boardSnapshot(): Raw {
    const columns: Raw = {}
    for (const status of this.statusIds()) columns[status] = this.board[status] ?? []
    return { version: LAYOUT_VERSION, columns }
  }

  private async writeBoard(): Promise<void> {
    const file = join(this.trackDir(), 'board.json')
    const text = JSON.stringify(this.boardSnapshot(), null, 2) + '\n'
    const current = await readFile(file, 'utf8').catch(() => null)
    if (current === text) return
    await atomicWrite(file, this.boardSnapshot())
  }

  /** Приводит board.json к реальным задачам: убирает лишние id, дописывает новые. */
  private async syncBoard(): Promise<void> {
    const next: Record<string, string[]> = {}
    for (const status of this.statusIds()) next[status] = this.columnIds(status)
    this.board = next
    await this.writeBoard()
  }

  // ---------- миграции ----------

  private async collectTakenIds(): Promise<Set<string>> {
    const taken = new Set<string>()
    const dirs = [this.dirOf(TASKS), this.dirOf(ARCHIVE)]
    const entries = await readdir(this.dirOf(TASKS), { withFileTypes: true }).catch(() => [])
    for (const entry of entries) if (entry.isDirectory()) dirs.push(join(this.dirOf(TASKS), entry.name))
    for (const dir of dirs) {
      for (const name of await this.listJson(dir)) {
        taken.add(stemOf(name))
        try {
          const raw = await readJsonObject(join(dir, name))
          if (typeof raw.id === 'string') taken.add(raw.id)
          if (typeof raw.legacyId === 'string') taken.add(raw.legacyId)
        } catch {
          // битый файл не мешает переносу остальных
        }
      }
    }
    return taken
  }

  /** Самый старый формат: .aitrack/idea.json со списком tasks. */
  private async migrateLegacyLists(): Promise<boolean> {
    let found = false
    for (const status of DEFAULT_STATUS_ORDER) {
      if (await exists(join(this.trackDir(), `${status}.json`))) found = true
    }
    if (!found) return false
    const taken = await this.collectTakenIds()
    let changed = false
    for (const status of DEFAULT_STATUS_ORDER) {
      const file = join(this.trackDir(), `${status}.json`)
      let json: Raw
      try {
        json = await readJsonObject(file)
      } catch (error) {
        if ((error as NodeJS.ErrnoException).code === 'ENOENT') continue
        this.extraErrors[`${status}.json`] = `${status}.json не читается. Файл не перезаписан.`
        continue
      }
      if (!Array.isArray(json.tasks)) {
        this.extraErrors[`${status}.json`] = `${status}.json без списка задач. Файл не перезаписан.`
        continue
      }
      if (this.adoptStatus(status)) changed = true
      const column = this.board[status] ?? []
      for (const item of json.tasks as unknown[]) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue
        const src = item as Raw
        const oldId = typeof src.id === 'string' ? src.id : ''
        if ((oldId && taken.has(oldId)) || (typeof src.legacyId === 'string' && taken.has(src.legacyId))) continue
        const id = await this.allocateId()
        const body: Raw = {
          ...src,
          id,
          status,
          polls: Array.isArray(src.polls) ? pollsFromArray(src.polls) : src.polls && typeof src.polls === 'object' ? src.polls : {}
        }
        delete body.order
        if (oldId && oldId !== id) body.legacyId = oldId
        if (typeof body.createdAt !== 'string') body.createdAt = new Date().toISOString()
        if (typeof body.title !== 'string') body.title = 'Без названия'
        if (typeof body.description !== 'string') body.description = ''
        await atomicWrite(this.pathIn(this.placeFor(status), `${id}.json`), body)
        column.push(id)
        if (oldId) taken.add(oldId)
        taken.add(id)
      }
      this.board[status] = column
      await unlink(file).catch(() => undefined)
    }
    await this.writeBoard()
    return changed
  }

  /** Формат v1: tasks/<статус>/DEV-1.json с полем order. Переносит в tasks/ или archive/. */
  private async migrateStatusFolders(): Promise<boolean> {
    const entries = await readdir(this.dirOf(TASKS), { withFileTypes: true }).catch(() => [])
    const folders = entries.filter((entry) => entry.isDirectory()).map((entry) => entry.name)
    if (folders.length === 0) return false
    let changed = false
    const moved: Array<{ id: string; status: string; order: number }> = []
    for (const folder of folders) {
      const dir = join(this.dirOf(TASKS), folder)
      for (const name of await this.listJson(dir)) {
        const from = join(dir, name)
        let raw: Raw
        try {
          raw = await readJsonObject(from)
        } catch (error) {
          const message = error instanceof Error ? error.message : 'ошибка чтения'
          this.extraErrors[`${folder}/${name}`] = `tasks/${folder}/${name}: ${message}. Не перенесён — исправьте файл.`
          continue
        }
        let status: string
        if (typeof raw.status === 'string' && this.hasStatus(raw.status)) status = raw.status
        else if (this.hasStatus(folder)) status = folder
        else if (this.adoptStatus(folder)) {
          status = folder
          changed = true
        } else status = this.fallbackStatus()
        const order = typeof raw.order === 'number' && Number.isFinite(raw.order) ? raw.order : numberOf(stemOf(name))
        raw.status = status
        delete raw.order
        const dest = this.pathIn(this.placeFor(status), name)
        if (await exists(dest)) {
          const other = await readFile(dest, 'utf8').catch(() => '')
          if (other.trim() !== JSON.stringify(raw, null, 2)) {
            this.extraErrors[`${folder}/${name}`] = `tasks/${folder}/${name}: ${name} уже есть в новой папке. Старый файл оставлен, сравните вручную.`
            continue
          }
        } else {
          await atomicWrite(dest, raw)
        }
        await unlink(from)
        moved.push({ id: stemOf(name), status, order })
      }
      await rmdir(dir).catch(() => undefined)
    }
    moved.sort((a, b) => a.order - b.order || byNumber(a.id, b.id))
    for (const item of moved) {
      const column = (this.board[item.status] ?? []).filter((id) => id !== item.id)
      column.push(item.id)
      this.board[item.status] = column
    }
    if (moved.length > 0) await this.writeBoard()
    return changed
  }

  // ---------- задачи ----------

  private async readTasks(): Promise<void> {
    const next: StoredTask[] = []
    for (const place of [TASKS, ARCHIVE] as const) {
      for (const fileName of await this.listJson(this.dirOf(place))) {
        const path = this.pathIn(place, fileName)
        const info = await stat(path).catch(() => null)
        if (!info?.isFile()) continue
        try {
          next.push({ place, fileName, raw: await readJsonObject(path), error: null })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'ошибка чтения'
          next.push({ place, fileName, raw: { id: stemOf(fileName) }, error: `${fileName}: ${message}` })
        }
      }
    }
    // одна и та же задача в tasks/ и archive/ — показываем одну, вторую отмечаем
    const seen = new Map<string, StoredTask>()
    for (const task of next) {
      const key = task.fileName.toLowerCase()
      const prev = seen.get(key)
      if (!prev) {
        seen.set(key, task)
        continue
      }
      task.error = `${task.fileName} лежит и в tasks/, и в archive/. Удалите лишний.`
    }
    this.stored = next
  }

  private async normalizeTasks(): Promise<void> {
    for (const task of this.stored) {
      if (task.error) continue
      const raw = task.raw
      const stem = stemOf(task.fileName)
      let fix = false
      if (raw.id !== stem) {
        raw.id = stem
        fix = true
      }
      const desired = this.knownStatus(raw.status)
      if (raw.status !== desired) {
        raw.status = desired
        fix = true
      }
      if (typeof raw.title !== 'string') {
        raw.title = 'Без названия'
        fix = true
      }
      if (typeof raw.description !== 'string') {
        raw.description = ''
        fix = true
      }
      if (typeof raw.createdAt !== 'string') {
        raw.createdAt = new Date().toISOString()
        fix = true
      }
      if (Array.isArray(raw.polls)) {
        raw.polls = pollsFromArray(raw.polls)
        fix = true
      }
      const place = this.placeFor(desired)
      if (task.place !== place) fix = true
      if (!fix) continue
      try {
        await this.writeTask(task, raw, place)
      } catch (error) {
        task.error = error instanceof Error ? error.message : 'не удалось записать'
      }
    }
  }

  private async writeTask(task: StoredTask, raw: Raw, place: Place): Promise<void> {
    await atomicWrite(this.pathIn(place, task.fileName), raw)
    if (task.place !== place) await unlink(this.locate(task)).catch(() => undefined)
    task.place = place
    task.raw = raw
  }

  private async syncNextNumber(): Promise<void> {
    const prefix = this.prefix()
    const pattern = new RegExp(`^${escapeRegExp(prefix)}-(\\d+)\\.json$`, 'i')
    let max = 0
    for (const task of this.stored) {
      const match = pattern.exec(task.fileName)
      if (match) max = Math.max(max, Number(match[1]))
    }
    const next = Math.max(this.nextNumberValue(), max + 1)
    if (this.settings.prefix === prefix && this.settings.nextNumber === next) return
    this.settings.prefix = prefix
    this.settings.nextNumber = next
    await this.writeSettings()
  }

  private async patchFields(task: StoredTask, mutate: (raw: Raw) => boolean, touchUpdated = true): Promise<void> {
    const raw = await readJsonObject(this.locate(task))
    const changed = mutate(raw)
    if (!changed) return
    if (touchUpdated) raw.updatedAt = new Date().toISOString()
    raw.status = this.knownStatus(raw.status)
    await this.writeTask(task, raw, this.placeFor(raw.status as string))
  }

  // ---------- settings ----------

  private async readSettingsFile(): Promise<Raw> {
    try {
      return await readJsonObject(join(this.trackDir(), 'settings.json'))
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') throw error
      const message = error instanceof Error ? error.message : 'ошибка чтения'
      throw new Error(`settings.json: ${message}`)
    }
  }

  private async readSettings(): Promise<void> {
    const file = join(this.trackDir(), 'settings.json')
    try {
      this.settings = await this.readSettingsFile()
      this.settingsError = null
    } catch (error) {
      const code = (error as NodeJS.ErrnoException).code
      if (code === 'ENOENT') {
        this.settings = defaultSettings(basename(this.root!))
        try {
          await atomicWrite(file, this.settings)
          this.settingsError = null
        } catch (writeError) {
          this.settingsError = writeError instanceof Error ? writeError.message : 'не удалось записать settings.json'
        }
        return
      }
      this.settings = { name: basename(this.root!) }
      this.settingsError = error instanceof Error ? error.message : 'settings.json: ошибка чтения'
    }
  }

  private async writeSettings(): Promise<void> {
    if (this.settingsError) throw new Error('settings.json повреждён. Исправьте файл.')
    await atomicWrite(join(this.trackDir(), 'settings.json'), this.settings)
  }

  private projectName(): string {
    const name = this.settings.name
    if (typeof name === 'string' && name.trim()) return name.trim()
    return basename(this.root!)
  }

  // ---------- INDEX.md ----------

  private async writeIndex(): Promise<void> {
    const lines: string[] = [
      `# ${this.projectName()} — индекс задач`,
      '',
      'Файл генерирует AiTrack при каждом изменении. Не редактируй его — меняй файлы задач.',
      'Активные задачи: tasks/<id>.json. Закрытые: archive/<id>.json, здесь только их число.',
      'Метки: `5lev` — сложность, `?2` — ждёт ответов человека, `ответы 3/3` — человек ответил на все вопросы.',
      ''
    ]
    for (const status of this.statusIds()) {
      const entry = this.statusMap()[status] as Raw
      const title = typeof entry.title === 'string' ? entry.title : status
      const kind = typeof entry.kind === 'string' ? entry.kind : 'idea'
      const tasks = this.ordered(status)
      lines.push(`## ${title} — ${status}, kind: ${kind} (${tasks.length})`)
      if (kind === 'closed') {
        lines.push(tasks.length > 0 ? `Лежат в archive/. Открывай по id, только если человек попросил.` : '—')
        lines.push('')
        continue
      }
      if (tasks.length === 0) lines.push('—')
      for (const task of tasks) {
        const view = viewTask(task.raw)
        if (!view) continue
        const marks: string[] = []
        if (view.complexity != null) marks.push(`${view.complexity}lev`)
        const polls = Object.values(view.polls)
        const open = polls.filter((poll) => poll.answer == null || poll.answer === '').length
        if (open > 0) marks.push(`?${open}`)
        else if (polls.length > 0) marks.push(`ответы ${polls.length}/${polls.length}`)
        const name = view.title.replace(/\s+/g, ' ').trim().slice(0, 140)
        lines.push(`- ${view.id}${marks.length ? ` [${marks.join(', ')}]` : ''} ${name}`)
      }
      lines.push('')
    }
    const broken = this.stored.filter((task) => task.error)
    if (broken.length > 0) {
      lines.push('## Битые файлы')
      for (const task of broken) lines.push(`- ${task.place}/${task.fileName}`)
      lines.push('')
    }
    await writeTextIfChanged(join(this.trackDir(), 'INDEX.md'), lines.join('\n'))
  }

  private view(): ProjectState {
    if (!this.root) throw new Error('Проект не открыт')
    const columns = {} as ProjectState['columns']
    const statuses = {} as ProjectState['statuses']
    const fileErrors: Record<string, string> = { ...this.extraErrors }
    for (const status of this.statusIds()) {
      const entry = this.statusMap()[status] as Raw
      const kind: StatusKind = isKind(entry.kind) ? entry.kind : 'idea'
      statuses[status] = {
        title: typeof entry.title === 'string' && entry.title.trim() ? entry.title.trim() : status,
        kind,
        description: typeof entry.description === 'string' ? entry.description : '',
        order: this.statusOrderOf(entry)
      }
      columns[status] = this.ordered(status)
        .map((task) => {
          const view = viewTask(task.raw)
          if (view) view.file = `.aitrack/${task.place}/${task.fileName}`
          return view
        })
        .filter((task): task is Task => task !== null)
    }
    for (const task of this.stored) {
      if (task.error) fileErrors[task.fileName] = task.error
    }
    if (this.settingsError) fileErrors.settings = this.settingsError
    return {
      path: this.root,
      name: this.projectName(),
      statuses,
      columns,
      fileErrors
    }
  }

  private publish(): void {
    const state = this.view()
    const json = JSON.stringify(state)
    if (json === this.lastJson) return
    this.lastJson = json
    this.lastMsg = { rev: this.lastMsg.rev + 1, state }
    this.onState(this.lastMsg)
  }
}
