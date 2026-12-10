import { mkdtemp, readFile, rm, writeFile } from 'fs/promises'
import { tmpdir } from 'os'
import { join } from 'path'
import { setLang } from '../shared/i18n'
import { ProjectStore } from '../src/main/project'
import type { StateEvent } from '../shared/types'

const dir = await mkdtemp(join(tmpdir(), 'aitrack-'))
let last: StateEvent = { rev: 0, state: null }
const store = new ProjectStore((event) => {
  last = event
})

try {
  await store.open(dir)
  assert(last.state?.columns.idea.length === 0, 'новая доска пустая')
  assert(last.state?.statuses.planing.kind === 'planing', 'тип planing')
  assert(last.state?.statuses.idea.order === 0 && last.state?.statuses.closed.order === 3, 'у статусов есть order')
  assert(last.state?.statuses.planing.description.includes('Do not do the task'), 'описание planing')
  const agents = await readFile(join(dir, '.aitrack', 'AGENTS.md'), 'utf8')
  assert(agents.includes('INDEX.md') && agents.includes('archive/'), 'AGENTS.md про плоскую раскладку')
  await writeFile(join(dir, '.aitrack', 'AGENTS.md'), 'CUSTOM', 'utf8')
  await store.open(dir)
  const rewritten = await readFile(join(dir, '.aitrack', 'AGENTS.md'), 'utf8')
  assert(rewritten.includes('## Columns and their kind') && !rewritten.includes('CUSTOM'), 'AGENTS.md перезаписывается при открытии')

  await store.createTask('idea', 'Тёмная тема')
  const created = last.state?.columns.idea[0]
  assert(created?.id === 'DEV-1', 'первая задача DEV-1')
  const taskFile = join(dir, '.aitrack', 'tasks', 'DEV-1.json')
  assert(created?.file === '.aitrack/tasks/DEV-1.json', 'путь задачи в состоянии')
  const raw = JSON.parse(await readFile(taskFile, 'utf8'))
  raw.priority = 2
  raw.complexity = 7
  raw.complexityReason = 'Может отвалиться БД'
  raw.polls = {
    dark_theme: { question: 'Вы хотите тёмную тему?', type: 'bool', answer: null, hint: 'для всего окна' },
    who_runs: { question: 'Запускать будете сами?', type: 'string', answer: null, options: ['Да, сам', 'Делегирую', 'Да, сам'] }
  }
  await writeFile(taskFile, JSON.stringify(raw, null, 2), 'utf8')
  await store.open(dir)
  const reloaded = last.state?.columns.idea[0]
  assert(reloaded?.polls.dark_theme?.question === 'Вы хотите тёмную тему?', 'опрос подхватился')
  assert(reloaded?.polls.dark_theme?.hint === 'для всего окна', 'hint виден')
  assert(reloaded?.polls.who_runs?.options?.join('|') === 'Да, сам|Делегирую', 'варианты ответов подхватились и без повторов')
  assert(reloaded?.complexity === 7, 'сложность видна')
  assert(reloaded?.complexityReason === 'Может отвалиться БД', 'причина сложности видна')

  await store.setPollAnswer('idea', 'DEV-1', 'dark_theme', true)
  await store.setPollAnswer('idea', 'DEV-1', 'who_runs', 'сам')
  await store.updateTask('idea', 'DEV-1', { description: 'Окно как на скрине' })
  await store.moveTask({ id: 'DEV-1', from: 'idea', to: 'planing', beforeId: null })

  const planFile = taskFile
  const plan = JSON.parse(await readFile(planFile, 'utf8'))
  assert(plan.status === 'planing', 'статус сменился, файл на месте')
  assert(plan.priority === 2, 'чужое поле сохранилось')
  assert(plan.description === 'Окно как на скрине', 'описание')
  assert(plan.polls.dark_theme.answer === true, 'bool ответ')
  assert(plan.polls.who_runs.answer === 'сам', 'string ответ')
  assert(plan.polls.who_runs.options.length === 3, 'варианты ответов сохранены')
  assert(plan.complexity === 7, 'сложность сохранена')
  assert(plan.complexityReason === 'Может отвалиться БД', 'причина сложности сохранена')
  assert(plan.polls.dark_theme.hint === 'для всего окна', 'hint не стёрт')
  assert(last.state?.columns.idea.length === 0, 'из идеи ушла')
  assert(last.state?.columns.planing.length === 1, 'в планировании одна')

  const broken = join(dir, '.aitrack', 'tasks', 'oops.json')
  await writeFile(broken, '{', 'utf8')
  await store.open(dir)
  assert(last.state?.fileErrors['oops.json']?.includes('oops.json'), 'битый файл виден')
  await store.createTask('closed', 'вторая')
  assert((await readFile(broken, 'utf8')) === '{', 'битый json не затёрт')
  assert(last.state?.columns.closed[0]?.id === 'DEV-2', 'вторая задача DEV-2')
  assert(last.state?.columns.closed[0]?.file === '.aitrack/archive/DEV-2.json', 'закрытая лежит в archive')
  await store.moveTask({ id: 'DEV-2', from: 'closed', to: 'planing', beforeId: 'DEV-1' })
  assert(last.state?.columns.planing.map((t) => t.id).join(',') === 'DEV-2,DEV-1', 'вставка перед DEV-1')
  assert(last.state?.columns.planing[0]?.file === '.aitrack/tasks/DEV-2.json', 'из архива вернулась в tasks')
  const board = JSON.parse(await readFile(join(dir, '.aitrack', 'board.json'), 'utf8'))
  assert(board.columns.planing.join(',') === 'DEV-2,DEV-1', 'порядок в board.json')
  const index = await readFile(join(dir, '.aitrack', 'INDEX.md'), 'utf8')
  assert(index.includes('- DEV-1 [7lev, answered 2/2]'), 'INDEX.md с метками')
  const aiTask = JSON.parse(await readFile(taskFile, 'utf8'))
  aiTask.status = 'closed'
  await writeFile(taskFile, JSON.stringify(aiTask, null, 2), 'utf8')
  await store.open(dir)
  assert(last.state?.columns.closed[0]?.file === '.aitrack/archive/DEV-1.json', 'ИИ сменил status — файл ушёл в archive')
  await store.moveTask({ id: 'DEV-1', from: 'closed', to: 'planing', beforeId: null })
  await store.moveTask({ id: 'DEV-2', from: 'planing', to: 'closed', beforeId: null })

  await store.addStatus({ id: 'review', title: 'Ревью', kind: 'inwork', description: 'Проверить перед закрытием' })
  assert(last.state?.statuses.review?.kind === 'inwork', 'статус добавлен')
  const addedSettings = JSON.parse(await readFile(join(dir, '.aitrack', 'settings.json'), 'utf8'))
  assert(addedSettings.statuses.review.order === 4, 'новый статус в конце')
  await store.moveStatus('review', 'inwork')
  const movedSettings = JSON.parse(await readFile(join(dir, '.aitrack', 'settings.json'), 'utf8'))
  assert(movedSettings.statuses.review.order === 2, 'review перед inwork')
  assert(Object.keys(last.state?.statuses ?? {}).join(',') === 'idea,planing,review,inwork,closed', 'порядок статусов на доске')
  await store.createTask('review', 'проверка')
  let blocked = false
  try {
    await store.deleteStatus('review')
  } catch {
    blocked = true
  }
  assert(blocked, 'статус с задачами не удаляется')
  const reviewId = last.state?.columns.review[0]?.id
  assert(reviewId, 'задача в новом статусе')
  await store.deleteTask('review', reviewId!)
  await store.deleteStatus('review')
  assert(!last.state?.statuses.review, 'пустой статус удалён')

  await store.addStatus({ id: 'testing', title: 'Testing', kind: 'hidden', description: '' })
  assert(last.state?.statuses.testing?.description.startsWith('Hidden from AI'), 'hidden: описание по умолчанию')
  await store.moveTask({ id: 'DEV-1', from: 'planing', to: 'testing', beforeId: null })
  assert(last.state?.columns.testing[0]?.file === '.aitrack/archive/DEV-1.json', 'hidden: файл в archive')
  const hiddenIndex = await readFile(join(dir, '.aitrack', 'INDEX.md'), 'utf8')
  assert(hiddenIndex.includes('kind: hidden (1)') && !hiddenIndex.includes('- DEV-1 '), 'hidden: в INDEX только счётчик')
  await store.updateStatus('testing', { kind: 'inwork' })
  assert(last.state?.columns.testing[0]?.file === '.aitrack/tasks/DEV-1.json', 'смена kind возвращает файл в tasks')

  setLang('ru')
  await store.refreshDocs()
  const agentsRu = await readFile(join(dir, '.aitrack', 'AGENTS.md'), 'utf8')
  const indexRu = await readFile(join(dir, '.aitrack', 'INDEX.md'), 'utf8')
  assert(agentsRu.includes('## Колонки и их kind') && agentsRu.includes('hidden — скрыто'), 'AGENTS.md на русском')
  assert(indexRu.includes('индекс задач'), 'INDEX.md на русском')
  let ruError = ''
  try {
    await store.createTask('nope', 'x')
  } catch (error) {
    ruError = (error as Error).message
  }
  assert(ruError === 'Неизвестный статус', 'ошибки на русском')
  setLang('en')

  await store.close()

  console.log('selfcheck ok')
} finally {
  await store.close()
  await rm(dir, { recursive: true, force: true })
}

function assert(condition: unknown, message: string): void {
  if (!condition) throw new Error(message)
}
