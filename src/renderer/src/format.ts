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

export function aiPrompt(projectPath: string, status: string, id: string, title: string): string {
  const sep = projectPath.includes('\\') ? '\\' : '/'
  const file = `${projectPath}${sep}.aitrack${sep}tasks${sep}${status}${sep}${id}.json`
  return [
    'Проработай задачу AiTrack.',
    `Файл: ${file}`,
    `id: ${id}`,
    `Статус: ${status}`,
    `Название: ${title}`,
    '',
    'Оцени сложность задачи и впиши в поле complexity целое число от 1 до 10.',
    'Рядом впиши complexityReason — коротко, почему столько: риск, объём кода или токенов.',
    '8 — придётся переписать значительную часть приложения, 10 — почти всё. Учитывай и объём изменений, и риск сломать.',
    'Если не хватает решений — допиши вопросы в polls этой задачи.',
    'Формат ключа: { "question": "...", "type": "bool" или "string", "answer": null, "options": ["..."] }.',
    'bool — да/нет, string — число или свободный текст.',
    'options — необязательные готовые варианты ответа; если ответ можно выбрать, предложи их, человек выберет один.',
    'Не меняй answer, если он уже не null, и не отвечай за человека.'
  ].join('\n')
}
