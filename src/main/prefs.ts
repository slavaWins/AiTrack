import { app } from 'electron'
import { mkdir, readFile, writeFile } from 'fs/promises'
import { join } from 'path'
import { DEFAULT_LANG, isLang, type Lang } from '../../shared/i18n'

interface Prefs {
  lang: Lang
}

function file(): string {
  return join(app.getPath('userData'), 'prefs.json')
}

export async function loadPrefs(): Promise<Prefs> {
  try {
    const json = JSON.parse(await readFile(file(), 'utf8')) as Partial<Prefs>
    return { lang: isLang(json.lang) ? json.lang : DEFAULT_LANG }
  } catch {
    return { lang: DEFAULT_LANG }
  }
}

export async function savePrefs(prefs: Prefs): Promise<void> {
  await mkdir(app.getPath('userData'), { recursive: true })
  await writeFile(file(), JSON.stringify(prefs, null, 2) + '\n', 'utf8')
}
