import { getLang, locale, t } from '../../../shared/i18n'

export function shortDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime()) || date.getTime() === 0) return ''
  return new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short' }).format(date).replace(/\.$/, '')
}

export function fullDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime()) || date.getTime() === 0) return ''
  return new Intl.DateTimeFormat(locale(), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  }).format(date)
}

function ruQuestions(count: number): string {
  const n = Math.abs(count)
  const mod10 = n % 10
  const mod100 = n % 100
  if (mod10 === 1 && mod100 !== 11) return 'вопрос'
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return 'вопроса'
  return 'вопросов'
}

/** «2/5 вопросов» или «2/5 questions» */
export function questionsLabel(answered: number, total: number): string {
  if (getLang() === 'ru') return t('board.questions', { a: answered, n: total, word: ruQuestions(total) })
  return total === 1 ? `${answered}/1 question` : t('board.questions', { a: answered, n: total })
}

export function aiPrompt(projectPath: string, file: string, id: string, statusTitle: string, title: string): string {
  const sep = projectPath.includes('\\') ? '\\' : '/'
  const join = (rel: string) => `${projectPath}${sep}${rel.split('/').join(sep)}`
  if (getLang() === 'ru') {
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
  return [
    'Work on this AiTrack task.',
    `Task file: ${join(file)}`,
    `Board rules: ${join('.aitrack/AGENTS.md')}`,
    `id: ${id}`,
    `Status: ${statusTitle}`,
    `Title: ${title}`,
    '',
    'Read AGENTS.md first — it says what you may do in this status.',
    'If the task has not been rated yet, set complexity (an integer 1–10) and complexityReason, one sentence why.',
    'If a decision is missing, add questions to polls in this file; do not answer for the person.',
    'Do not change an answer that is already not null.'
  ].join('\n')
}
