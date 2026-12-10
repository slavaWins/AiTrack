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

interface StoredTask {
  folder: string
  fileName: string
  raw: Raw
  error: string | null
}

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
    polls: viewPolls(raw.polls)
  }
  if (typeof raw.updatedAt === 'string') task.updatedAt = raw.updatedAt
  const complexity = viewComplexity(raw.complexity)
  if (complexity !== undefined) task.complexity = complexity
  if (typeof raw.complexityReason === 'string' && raw.complexityReason.trim()) {
    task.complexityReason = raw.complexityReason.trim().slice(0, 500)
  }
  return task
}

export async function ensureProject(root: string): Promise<void> {
  const dir = join(root, '.aitrack')
  await mkdir(join(dir, 'tasks'), { recursive: true })
  const settings = join(dir, 'settings.json')
  if (!(await exists(settings))) {
    await atomicWrite(settings, defaultSettings(basename(root)))
    for (const status of DEFAULT_STATUS_ORDER) await mkdir(join(dir, 'tasks', status), { recursive: true })
  }
  const agents = join(dir, 'AGENTS.md')
  await writeFile(agents, AGENTS_MD, 'utf8')
}

export class ProjectStore {
  private root: string | null = null
  private stored: StoredTask[] = []
  private settings: Raw = {}
  private settingsError: string | null = null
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
        this.bindWatch()
        return this.view()
      } catch (error) {
        await this.closeInner({ silent: true })
        if (prev) {
          try {
            await ensureProject(prev)
            this.root = prev
            await this.reloadFromDisk()
            this.bindWatch()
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
      const order = this.ordered(status).reduce((max, task) => Math.max(max, this.orderOf(task)), -1) + 1
      await atomicWrite(this.taskPath(status, `${id}.json`), {
        id,
        title: clean.slice(0, 500),
        description: '',
        status,
        order,
        createdAt: new Date().toISOString(),
        polls: {}
      })
      await this.reloadFromDisk()
    })
  }

  updateTask(status: StatusId, id: string, patch: { title?: string; description?: string }): Promise<void> {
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

  setPollAnswer(status: StatusId, id: string, key: string, answer: boolean | string | null): Promise<void> {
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

  deleteTask(status: StatusId, id: string): Promise<void> {
    return this.run(async () => {
      this.assertOpen()
      const task = this.taskOrThrow(id)
      await unlink(this.locate(task))
      await this.reloadFromDisk()
    })
  }

  moveTask(payload: MovePayload): Promise<void> {
    return this.run(async () => {
      this.assertOpen()
      if (!this.hasStatus(payload.from) || !this.hasStatus(payload.to)) throw new Error('Неизвестный статус')
      const moving = this.taskOrThrow(payload.id)
      if (moving.raw.status !== payload.from) throw new Error('Задача уже в другой колонке')
      const target = this.ordered(payload.to).filter((task) => task.fileName !== moving.fileName)
      let index = target.length
      if (payload.beforeId && payload.beforeId !== payload.id) {
        const before = target.findIndex((task) => task.raw.id === payload.beforeId)
        if (before >= 0) index = before
      }
      target.splice(index, 0, moving)
      for (let i = 0; i < target.length; i++) {
        const task = target[i]
        const fields: Raw = {}
        if (task.raw.status !== payload.to) fields.status = payload.to
        if (task.raw.order !== i) fields.order = i
        if (Object.keys(fields).length === 0) continue
        await this.patchFields(task, (raw) => {
          let changed = false
          for (const [key, value] of Object.entries(fields)) {
            if (raw[key] !== value) {
              raw[key] = value
              changed = true
            }
          }
          return changed
        }, fields.status !== undefined)
      }
      await this.reloadFromDisk()
    })
  }

  updateStatus(status: StatusId, patch: StatusPatch): Promise<void> {
    return this.run(async () => {
      this.assertOpen()
      if (!isStatus(status) || !this.hasStatus(status)) throw new Error('Неизвестный статус')
      if (this.settingsError) throw new Error('settings.json повреждён. Исправьте файл.')
      const fresh = await this.readSettingsFile()
      this.settings = fresh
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
      this.publish()
    })
  }

  moveStatus(status: StatusId, beforeId: StatusId | null): Promise<void> {
    return this.run(async () => {
      this.assertOpen()
      if (!isStatus(status) || !this.hasStatus(status)) throw new Error('Неизвестный статус')
      if (beforeId !== null && (!isStatus(beforeId) || !this.hasStatus(beforeId))) throw new Error('Неизвестный статус')
      if (this.settingsError) throw new Error('settings.json повреждён. Исправьте файл.')
      if (beforeId === status) return
      const fresh = await this.readSettingsFile()
      this.settings = fresh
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
        const entry = map[id] as Raw
        entry.order = position
      })
      await this.writeSettings()
      this.publish()
    })
  }

  addStatus(draft: StatusDraft): Promise<void> {
    return this.run(async () => {
      this.assertOpen()
      if (this.settingsError) throw new Error('settings.json повреждён. Исправьте файл.')
      const id = draft.id.trim().toLowerCase()
      if (!isStatus(id)) throw new Error('Id: латиница с маленькой буквы, дальше цифры и _')
      const fresh = await this.readSettingsFile()
      this.settings = fresh
      this.normalizeSettings()
      if (this.hasStatus(id)) throw new Error('Такой статус уже есть')
      const title = draft.title.trim().slice(0, 80)
      if (!title) throw new Error('Нужно название')
      if (!isKind(draft.kind)) throw new Error('Неизвестный тип')
      const description = draft.description.trim().slice(0, 500) || kindDescription(draft.kind)
      this.statusMap()[id] = { title, kind: draft.kind, description, order: this.statusIds().length }
      await mkdir(join(this.tasksDir(), id), { recursive: true })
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
      const dir = join(this.tasksDir(), status)
      const left = await readdir(dir).catch(() => [] as string[])
      if (left.some((name) => name !== '.' && name !== '..')) throw new Error('В папке статуса ещё есть файлы')
      const fresh = await this.readSettingsFile()
      this.settings = fresh
      this.normalizeSettings()
      const map = this.statusMap()
      delete map[status]
      this.statusIds().forEach((id, index) => {
        const entry = map[id] as Raw
        entry.order = index
      })
      await this.writeSettings()
      await rmdir(dir).catch(() => undefined)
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

  private tasksDir(): string {
    return join(this.trackDir(), 'tasks')
  }

  private taskPath(folder: StatusId | '', fileName: string): string {
    return folder ? join(this.tasksDir(), folder, fileName) : join(this.tasksDir(), fileName)
  }

  private locate(task: StoredTask): string {
    return this.taskPath(task.folder, task.fileName)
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

  private orderOf(task: StoredTask): number {
    return typeof task.raw.order === 'number' && Number.isFinite(task.raw.order) ? task.raw.order : 0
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

  private async taskFolders(): Promise<string[]> {
    const ids = new Set(this.statusIds())
    const names = await readdir(this.tasksDir(), { withFileTypes: true }).catch(() => [])
    for (const entry of names) {
      if (entry.isDirectory() && isStatus(entry.name)) ids.add(entry.name)
    }
    return [...ids]
  }

  private async adoptFolders(): Promise<boolean> {
    let changed = false
    const seen = new Set<string>()
    for (const task of this.stored) {
      if (!task.folder || !isStatus(task.folder) || seen.has(task.folder) || this.hasStatus(task.folder)) continue
      seen.add(task.folder)
      const preset = this.preset(task.folder)
      const kind: StatusKind = preset?.kind ?? (isKind(task.folder) ? task.folder : 'idea')
      this.statusMap()[task.folder] = {
        title: preset?.title ?? task.folder,
        kind,
        description: preset?.description ?? kindDescription(kind),
        order: this.statusIds().length
      }
      changed = true
    }
    return changed
  }

  private ordered(status: StatusId): StoredTask[] {
    return this.stored
      .filter((task) => !task.error && task.raw.status === status)
      .sort((a, b) => this.orderOf(a) - this.orderOf(b) || a.fileName.localeCompare(b.fileName, undefined, { numeric: true }))
  }

  private async listTaskFiles(): Promise<string[]> {
    const names: string[] = []
    const root = await readdir(this.tasksDir()).catch(() => [] as string[])
    names.push(...root)
    for (const status of await this.taskFolders()) {
      const nested = await readdir(join(this.tasksDir(), status)).catch(() => [] as string[])
      names.push(...nested)
    }
    return names
  }

  private async allocateId(): Promise<string> {
    const prefix = this.prefix()
    const names = await this.listTaskFiles()
    const pattern = new RegExp(`^${escapeRegExp(prefix)}-(\\d+)\\.json$`, 'i')
    let max = this.nextNumberValue() - 1
    for (const name of names) {
      const match = pattern.exec(name)
      if (match) max = Math.max(max, Number(match[1]))
    }
    for (const task of this.stored) {
      const match = pattern.exec(task.fileName)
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
    this.extraErrors = {}
    this.lastJson = ''
    if (!opts?.silent) {
      this.lastMsg = { rev: this.lastMsg.rev + 1, state: null }
      this.onState(this.lastMsg)
    }
  }

  private bindWatch(): void {
    for (const watcher of this.watchers) watcher.close()
    this.watchers = []
    const watched = [this.trackDir(), this.tasksDir(), ...this.statusIds().map((status) => join(this.tasksDir(), status))]
    for (const dir of watched) {
      const watcher = watch(dir, (_event, filename) => {
        if (!this.root) return
        if (filename) {
          const name = filename.toString()
          if (name.endsWith('.tmp')) return
          if (!name.endsWith('.json') && name !== 'settings.json') return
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
    await mkdir(this.tasksDir(), { recursive: true })
    await this.readSettings()
    let dirty = false
    if (!this.settingsError) dirty = this.normalizeSettings()
    for (const status of this.statusIds()) await mkdir(join(this.tasksDir(), status), { recursive: true })
    await this.migrateLegacy()
    await this.shelveFlatTasks()
    await this.readTasks()
    if (!this.settingsError && (await this.adoptFolders())) dirty = true
    for (const status of this.statusIds()) await mkdir(join(this.tasksDir(), status), { recursive: true })
    await this.normalizeTasks()
    await this.syncNextNumber()
    if (dirty && !this.settingsError) await this.writeSettings()
    await this.refreshAgents()
    this.bindWatch()
    this.publish()
  }

  private async refreshAgents(): Promise<void> {
    const agents = join(this.trackDir(), 'AGENTS.md')
    await writeFile(agents, AGENTS_MD, 'utf8')
  }

  private async collectTakenIds(): Promise<Set<string>> {
    const taken = new Set<string>()
    const names = await this.listTaskFiles()
    for (const status of ['', ...(await this.taskFolders())]) {
      const folder = status
      const dir = folder ? join(this.tasksDir(), folder) : this.tasksDir()
      const entries = await readdir(dir).catch(() => [] as string[])
      for (const name of entries) {
        if (!name.toLowerCase().endsWith('.json') || !names.includes(name)) continue
        try {
          const info = await stat(join(dir, name))
          if (!info.isFile()) continue
          const raw = JSON.parse(stripBom(await readFile(join(dir, name), 'utf8'))) as Raw
          if (typeof raw.id === 'string') taken.add(raw.id)
          if (typeof raw.legacyId === 'string') taken.add(raw.legacyId)
        } catch {
          // битый файл не мешает переносу остальных
        }
      }
    }
    return taken
  }

  private async migrateLegacy(): Promise<void> {
    const taken = await this.collectTakenIds()

    for (const status of DEFAULT_STATUS_ORDER) {
      const file = join(this.trackDir(), `${status}.json`)
      let text: string
      try {
        text = stripBom(await readFile(file, 'utf8'))
      } catch {
        continue
      }
      let json: unknown
      try {
        json = JSON.parse(text)
      } catch {
        this.extraErrors[`${status}.json`] = `${status}.json не читается. Файл не перезаписан.`
        continue
      }
      if (!json || typeof json !== 'object' || Array.isArray(json) || !Array.isArray((json as Raw).tasks)) {
        this.extraErrors[`${status}.json`] = `${status}.json без списка задач. Файл не перезаписан.`
        continue
      }
      let order = 0
      for (const item of (json as Raw).tasks as unknown[]) {
        if (!item || typeof item !== 'object' || Array.isArray(item)) continue
        const src = item as Raw
        const oldId = typeof src.id === 'string' ? src.id : ''
        if ((oldId && taken.has(oldId)) || (typeof src.legacyId === 'string' && taken.has(src.legacyId))) continue
        const id = await this.allocateId()
        const body: Raw = {
          ...src,
          id,
          status,
          order,
          polls: Array.isArray(src.polls) ? pollsFromArray(src.polls) : src.polls && typeof src.polls === 'object' ? src.polls : {}
        }
        if (oldId && oldId !== id) body.legacyId = oldId
        if (typeof body.createdAt !== 'string') body.createdAt = new Date().toISOString()
        if (typeof body.title !== 'string') body.title = 'Без названия'
        if (typeof body.description !== 'string') body.description = ''
        await atomicWrite(this.taskPath(status, `${id}.json`), body)
        if (oldId) taken.add(oldId)
        taken.add(id)
        order += 1
      }
      await unlink(file).catch(() => undefined)
    }
  }

  private async shelveFlatTasks(): Promise<void> {
    const names = await readdir(this.tasksDir()).catch(() => [] as string[])
    for (const name of names) {
      if (!name.toLowerCase().endsWith('.json')) continue
      const from = join(this.tasksDir(), name)
      const info = await stat(from).catch(() => null)
      if (!info?.isFile()) continue
      let raw: Raw
      try {
        const json: unknown = JSON.parse(stripBom(await readFile(from, 'utf8')))
        if (!json || typeof json !== 'object' || Array.isArray(json)) continue
        raw = json as Raw
      } catch {
        continue
      }
      const status = isStatus(raw.status) ? raw.status : this.fallbackStatus()
      raw.status = status
      const dest = this.taskPath(status, name)
      if (await exists(dest)) {
        this.extraErrors[name] = `${name} уже есть в tasks/${status}. Файл в корне tasks не перезаписан.`
        continue
      }
      await atomicWrite(dest, raw)
      await unlink(from)
    }
  }

  private async readTasks(): Promise<void> {
    const next: StoredTask[] = []
    const folders = ['', ...(await this.taskFolders())]
    for (const folder of folders) {
      const dir = folder ? join(this.tasksDir(), folder) : this.tasksDir()
      const names = await readdir(dir).catch(() => [] as string[])
      for (const fileName of names) {
        if (!fileName.toLowerCase().endsWith('.json') || fileName.toLowerCase().endsWith('.tmp')) continue
        const path = join(dir, fileName)
        const info = await stat(path).catch(() => null)
        if (!info?.isFile()) continue
        try {
          const text = stripBom(await readFile(path, 'utf8'))
          const json: unknown = JSON.parse(text)
          if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error('в корне нужен объект')
          next.push({ folder, fileName, raw: json as Raw, error: null })
        } catch (error) {
          const message = error instanceof Error ? error.message : 'ошибка чтения'
          next.push({ folder, fileName, raw: { id: fileName.replace(/\.json$/i, '') }, error: `${fileName}: ${message}` })
        }
      }
    }
    this.stored = next
  }

  private async normalizeTasks(): Promise<void> {
    for (const task of this.stored) {
      if (task.error) continue
      const raw = task.raw
      const stem = task.fileName.replace(/\.json$/i, '')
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
      if (typeof raw.order !== 'number' || !Number.isFinite(raw.order)) {
        const match = /-(\d+)$/.exec(stem)
        raw.order = match ? Number(match[1]) : 0
        fix = true
      }
      if (Array.isArray(raw.polls)) {
        raw.polls = pollsFromArray(raw.polls)
        fix = true
      }
      if (task.folder !== desired) fix = true
      if (!fix) continue
      try {
        await atomicWrite(this.taskPath(desired, task.fileName), raw)
        if (task.folder !== desired) await unlink(this.locate(task)).catch(() => undefined)
        task.folder = desired
      } catch (error) {
        task.error = error instanceof Error ? error.message : 'не удалось записать'
      }
    }
  }

  private async syncNextNumber(): Promise<void> {
    if (this.settingsError) return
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
    const raw = await this.readTaskFile(task)
    const changed = mutate(raw)
    if (!changed) return
    if (touchUpdated) raw.updatedAt = new Date().toISOString()
    const folder = this.knownStatus(raw.status)
    raw.status = folder
    await atomicWrite(this.taskPath(folder, task.fileName), raw)
    if (task.folder !== folder) await unlink(this.locate(task)).catch(() => undefined)
    task.folder = folder
    task.raw = raw
  }

  private async readTaskFile(task: StoredTask): Promise<Raw> {
    const text = stripBom(await readFile(this.locate(task), 'utf8'))
    const json: unknown = JSON.parse(text)
    if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error(`${task.fileName}: в корне нужен объект`)
    return json as Raw
  }

  private async readSettingsFile(): Promise<Raw> {
    const text = stripBom(await readFile(join(this.trackDir(), 'settings.json'), 'utf8'))
    const json: unknown = JSON.parse(text)
    if (!json || typeof json !== 'object' || Array.isArray(json)) throw new Error('settings.json: в корне нужен объект')
    return json as Raw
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
      const message = error instanceof Error ? error.message : 'ошибка чтения'
      this.settingsError = message.startsWith('settings.json') ? message : `settings.json: ${message}`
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
        .map((task) => viewTask(task.raw))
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
