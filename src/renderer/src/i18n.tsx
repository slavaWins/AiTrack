import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { DEFAULT_LANG, setLang as setSharedLang, t, type Lang } from '../../../shared/i18n'

interface LangState {
  lang: Lang
  ready: boolean
  setLang: (lang: Lang) => void
}

const LangContext = createContext<LangState>({ lang: DEFAULT_LANG, ready: false, setLang: () => undefined })

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(DEFAULT_LANG)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (!window.aitrack) {
      setReady(true)
      return
    }
    void window.aitrack
      .getLang()
      .then((value) => {
        setSharedLang(value)
        setLangState(value)
      })
      .catch(() => undefined)
      .finally(() => setReady(true))
  }, [])

  useEffect(() => {
    document.documentElement.lang = lang
  }, [lang])

  const setLang = useCallback((next: Lang) => {
    setSharedLang(next)
    setLangState(next)
    void window.aitrack?.setLang(next).catch(() => undefined)
  }, [])

  return <LangContext.Provider value={{ lang, ready, setLang }}>{children}</LangContext.Provider>
}

export function useLang(): LangState {
  return useContext(LangContext)
}

/** Подписывает компонент на смену языка и возвращает t. */
export function useT(): typeof t {
  useContext(LangContext)
  return t
}
