export function shortDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime()) || date.getTime() === 0) return ''
  return new Intl.DateTimeFormat('ru-RU', { day: 'numeric', month: 'short' }).format(date).replace(/\.$/, '')
}

export function fullDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime()) || date.getTime() === 0) return ''
  return new Intl.DateTimeFormat('ru-RU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

export function questionLabel(count: number): string {
  const n = Math.abs(count)
  const mod10 = n % 10
  const mod100 = n % 100
  let word = 'вопросов'
  if (mod10 === 1 && mod100 !== 11) word = 'вопрос'
  else if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) word = 'вопроса'
  return `${count} ${word}`
}

export function aiPrompt(projectPath: string, file: string, id: string, statusTitle: string, title: string): string {
  const sep = projectPath.includes('\\') ? '\\' : '/'
  const join = (rel: string) => `${projectPath}${sep}${rel.split('/').join(sep)}`
  return [
    'Проработай задачу AiTrack.',
    `Файл задачи: ${join(file)}`,
    `Правила доски: ${join('.aitrack/AGENTS.md')}`,
    `id: ${id}`,
    `Статус: ${statusTitle}`,
    `Название: ${title}`,
    '',
    'Сначала прочитай AGENTS.md — там описано, что можно делать в этом статусе.',
    'Если задачу ещё не оценивали — впиши complexity (целое 1–10) и complexityReason, одной фразой почему.',
    'Если не хватает решений — допиши вопросы в polls этого файла, не отвечай за человека.',
    'Не меняй answer, если он уже не null.'
  ].join('\n')
}
