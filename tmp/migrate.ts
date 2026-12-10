import { ProjectStore } from '../src/main/project'

const store = new ProjectStore(() => undefined)
const state = await store.open('E:\\projectsUnity\\DeadAndreas')
for (const status of ['idea', 'planing', 'inwork', 'closed'] as const) {
  console.log(status, state.columns[status].map((task) => `${task.id} ${task.title}`).join(' | '))
}
console.log('errors', state.fileErrors)
await store.close()
