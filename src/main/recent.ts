import { app } from 'electron'
import { mkdir, readFile, writeFile } from 'fs/promises'
import { join, resolve } from 'path'
import type { RecentProject } from '../../shared/types'

const MAX = 10

function file(): string {
  return join(app.getPath('userData'), 'recent.json')
}

function samePath(a: string, b: string): boolean {
  const left = resolve(a)
  const right = resolve(b)
  return process.platform === 'win32' ? left.toLowerCase() === right.toLowerCase() : left === right
}

function isRecent(value: unknown): value is RecentProject {
  if (!value || typeof value !== 'object') return false
  const item = value as RecentProject
  return typeof item.path === 'string' && typeof item.name === 'string' && typeof item.openedAt === 'string'
}

export async function listRecent(): Promise<RecentProject[]> {
  try {
    const json: unknown = JSON.parse(await readFile(file(), 'utf8'))
    if (!Array.isArray(json)) return []
    return json.filter(isRecent).slice(0, MAX)
  } catch {
    return []
  }
}

async function save(items: RecentProject[]): Promise<RecentProject[]> {
  await mkdir(app.getPath('userData'), { recursive: true })
  const next = items.slice(0, MAX)
  await writeFile(file(), JSON.stringify(next, null, 2) + '\n', 'utf8')
  return next
}

export async function touchRecent(entry: RecentProject): Promise<RecentProject[]> {
  const all = await listRecent()
  return save([entry, ...all.filter((item) => !samePath(item.path, entry.path))])
}

export async function forgetRecent(path: string): Promise<RecentProject[]> {
  const all = await listRecent()
  return save(all.filter((item) => !samePath(item.path, path)))
}
