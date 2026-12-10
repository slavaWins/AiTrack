import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { ProjectStore } from '../src/main/project.ts'

const root = 'E:\\projectsUnity\\DeadAndreas'
const store = new ProjectStore(() => undefined)
const state = await store.open(root)
const columns = Object.fromEntries(
  Object.entries(state.columns).map(([status, tasks]) => [
    status,
    tasks.map((task) => ({
      id: task.id,
      polls: Object.keys(task.polls),
      updatedAt: task.updatedAt ?? null
    }))
  ])
)
console.log(JSON.stringify({ name: state.name, errors: state.fileErrors, statuses: state.statuses, columns }, null, 2))
await store.close()

async function walk(dir: string, prefix = ''): Promise<string[]> {
  const names = await readdir(dir, { withFileTypes: true })
  const out: string[] = []
  for (const entry of names) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name
    if (entry.isDirectory()) out.push(...(await walk(join(dir, entry.name), rel)))
    else out.push(rel)
  }
  return out
}

console.log((await walk(join(root, '.aitrack'))).sort().join('\n'))
