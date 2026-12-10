import { useEffect, useRef, useState } from 'react'
import type { ProjectState, StateEvent } from '../../../shared/types'
import { Board } from './Board'
import { Welcome } from './Welcome'
import { useLang, useT } from './i18n'

export function App() {
  const [state, setState] = useState<ProjectState | null>(null)
  const [ready, setReady] = useState(false)
  const rev = useRef(0)
  const t = useT()
  const { ready: langReady } = useLang()

  useEffect(() => {
    if (!window.aitrack) {
      setReady(true)
      return
    }
    const apply = (event: StateEvent) => {
      if (event.rev < rev.current) return
      rev.current = event.rev
      setState(event.state)
      setReady(true)
    }
    const off = window.aitrack.onState(apply)
    void window.aitrack.getState().then(apply).catch(() => setReady(true))
    return off
  }, [])

  useEffect(() => {
    document.title = state ? `AiTrack — ${state.name}` : 'AiTrack'
  }, [state])

  if (!window.aitrack) {
    return <div className="boot-msg">{t('boot.noApi')}</div>
  }
  if (!ready || !langReady) return <div className="boot" />
  if (!state) return <Welcome />
  return <Board state={state} />
}
