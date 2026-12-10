import { TITLE_MAX } from '../../../shared/types'

export function TitleCounter({ length, className = '' }: { length: number; className?: string }) {
  const full = length >= TITLE_MAX
  return (
    <div className={['title-counter', full ? 'full' : '', className].filter(Boolean).join(' ')}>
      {length}/{TITLE_MAX}
    </div>
  )
}
