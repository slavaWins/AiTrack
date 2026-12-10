import { existsSync } from 'fs'
import { app, BrowserWindow, Menu, clipboard, dialog, ipcMain, nativeTheme, screen, shell } from 'electron'
import { join } from 'path'
import { isLang, setLang, getLang, t } from '../../shared/i18n'
import { IPC } from '../../shared/ipc'
import { isKind, isStatus, type MovePayload, type StateEvent, type StatusDraft, type StatusId, type StatusPatch } from '../../shared/types'
import { ProjectStore } from './project'
import { loadPrefs, savePrefs } from './prefs'
import { forgetRecent, listRecent, touchRecent } from './recent'

nativeTheme.themeSource = 'dark'

let win: BrowserWindow | null = null
let mode: 'welcome' | 'board' = 'welcome'
let boardBounds: Electron.Rectangle | null = null

const store = new ProjectStore((event) => {
  present(event)
})

function present(event: StateEvent): void {
  if (!win) return
  const next = event.state ? 'board' : 'welcome'
  if (next !== mode) {
    mode = next
    if (next === 'board') showBoard()
    else showWelcome()
  }
  win.setTitle(event.state ? `AiTrack — ${event.state.name}` : 'AiTrack')
  win.webContents.send(IPC.state, event)
}

function showBoard(): void {
  if (!win) return
  win.setBackgroundColor('#050505')
  win.setResizable(true)
  win.setMaximizable(true)
  win.setFullScreenable(true)
  win.setMinimumSize(960, 640)
  if (boardBounds && boardBounds.width >= 960 && boardBounds.height >= 640) {
    win.setBounds(boardBounds)
    return
  }
  const area = screen.getPrimaryDisplay().workAreaSize
  win.setSize(Math.min(1480, Math.max(1100, area.width - 48)), Math.min(960, Math.max(720, area.height - 48)))
  win.center()
}

function showWelcome(): void {
  if (!win) return
  if (win.isMaximized()) win.unmaximize()
  win.setBackgroundColor('#0e0e10')
  win.setFullScreenable(false)
  win.setMinimumSize(860, 520)
  win.setResizable(true)
  win.setMaximizable(true)
  win.setSize(1040, 680)
  win.center()
}

function appIcon(): string | undefined {
  const file = app.isPackaged ? join(process.resourcesPath, 'icon.png') : join(app.getAppPath(), 'build', 'icon.png')
  return existsSync(file) ? file : undefined
}

function createWindow(): void {
  win = new BrowserWindow({
    width: 1040,
    height: 680,
    minWidth: 860,
    minHeight: 520,
    resizable: true,
    maximizable: true,
    minimizable: true,
    fullscreenable: false,
    backgroundColor: '#0e0e10',
    autoHideMenuBar: true,
    show: false,
    title: 'AiTrack',
    icon: appIcon(),
    webPreferences: {
      preload: join(__dirname, '../preload/index.mjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false
    }
  })

  win.on('ready-to-show', () => win?.show())
  win.on('resize', () => {
    if (mode === 'board' && win && !win.isMinimized()) boardBounds = win.getBounds()
  })
  win.webContents.on('did-finish-load', () => {
    win?.webContents.send(IPC.state, store.message)
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  win.webContents.on('will-navigate', (event) => {
    const current = win?.webContents.getURL()
    if (current && event.url !== current) event.preventDefault()
  })

  if (process.env.ELECTRON_RENDERER_URL) win.loadURL(process.env.ELECTRON_RENDERER_URL)
  else win.loadFile(join(__dirname, '../renderer/index.html'))
}

function requireStatus(value: unknown): StatusId {
  if (!isStatus(value)) throw new Error(t('err.unknownStatus'))
  return value
}

function asMove(value: unknown): MovePayload {
  if (!value || typeof value !== 'object') throw new Error(t('err.badMove'))
  const payload = value as MovePayload
  if (!isStatus(payload.from) || !isStatus(payload.to) || typeof payload.id !== 'string') {
    throw new Error(t('err.badMove'))
  }
  if (payload.beforeId != null && typeof payload.beforeId !== 'string') throw new Error(t('err.badMove'))
  return { id: payload.id, from: payload.from, to: payload.to, beforeId: payload.beforeId ?? null }
}

ipcMain.handle(IPC.current, () => store.message)

ipcMain.handle(IPC.pick, async () => {
  const result = await dialog.showOpenDialog(win!, {
    title: t('main.pickTitle'),
    buttonLabel: t('main.pickButton'),
    properties: ['openDirectory', 'createDirectory']
  })
  if (result.canceled || !result.filePaths[0]) return
  const state = await store.open(result.filePaths[0])
  await touchRecent({ path: state.path, name: state.name, openedAt: new Date().toISOString() }).catch((error) => {
    console.error(error)
  })
})

ipcMain.handle(IPC.open, async (_event, folder: unknown) => {
  if (typeof folder !== 'string' || !folder.trim()) throw new Error(t('err.folderNotFound'))
  const state = await store.open(folder)
  await touchRecent({ path: state.path, name: state.name, openedAt: new Date().toISOString() }).catch((error) => {
    console.error(error)
  })
})

ipcMain.handle(IPC.close, () => store.close())
ipcMain.handle(IPC.recent, () => listRecent())
ipcMain.handle(IPC.forget, (_event, folder: unknown) => {
  if (typeof folder !== 'string') return listRecent()
  return forgetRecent(folder)
})

ipcMain.handle(IPC.create, (_event, status: unknown, title: unknown) => {
  if (typeof title !== 'string') throw new Error(t('err.titleRequired'))
  return store.createTask(requireStatus(status), title)
})

ipcMain.handle(IPC.update, (_event, status: unknown, id: unknown, patch: unknown) => {
  if (typeof id !== 'string') throw new Error(t('err.taskNotFound'))
  const body = patch && typeof patch === 'object' ? (patch as { title?: unknown; description?: unknown }) : {}
  return store.updateTask(requireStatus(status), id, {
    title: typeof body.title === 'string' ? body.title : undefined,
    description: typeof body.description === 'string' ? body.description : undefined
  })
})

ipcMain.handle(IPC.poll, (_event, status: unknown, id: unknown, key: unknown, answer: unknown) => {
  if (typeof id !== 'string' || typeof key !== 'string') throw new Error(t('err.pollNotFound'))
  if (answer !== null && typeof answer !== 'boolean' && typeof answer !== 'string') throw new Error(t('err.badAnswer'))
  return store.setPollAnswer(requireStatus(status), id, key, answer)
})

ipcMain.handle(IPC.delete, (_event, status: unknown, id: unknown) => {
  if (typeof id !== 'string') throw new Error(t('err.taskNotFound'))
  return store.deleteTask(requireStatus(status), id)
})

ipcMain.handle(IPC.move, (_event, payload: unknown) => store.moveTask(asMove(payload)))

ipcMain.handle(IPC.updateStatus, (_event, status: unknown, patch: unknown) => {
  const body = patch && typeof patch === 'object' ? (patch as StatusPatch) : {}
  const next: StatusPatch = {}
  if (typeof body.title === 'string') next.title = body.title
  if (body.kind !== undefined) {
    if (!isKind(body.kind)) throw new Error(t('err.unknownKind'))
    next.kind = body.kind
  }
  if (typeof body.description === 'string') next.description = body.description
  return store.updateStatus(requireStatus(status), next)
})

ipcMain.handle(IPC.moveStatus, (_event, status: unknown, beforeId: unknown) => {
  if (beforeId !== null && !isStatus(beforeId)) throw new Error(t('err.unknownStatus'))
  return store.moveStatus(requireStatus(status), beforeId)
})

ipcMain.handle(IPC.addStatus, (_event, draft: unknown) => {
  const body = draft && typeof draft === 'object' ? (draft as StatusDraft) : ({} as StatusDraft)
  if (typeof body.id !== 'string' || typeof body.title !== 'string' || typeof body.description !== 'string' || !isKind(body.kind)) {
    throw new Error(t('err.badStatus'))
  }
  return store.addStatus(body)
})

ipcMain.handle(IPC.deleteStatus, (_event, status: unknown) => store.deleteStatus(requireStatus(status)))

ipcMain.handle(IPC.reveal, async () => {
  if (!store.rootPath) throw new Error(t('err.projectClosed'))
  const error = await shell.openPath(join(store.rootPath, '.aitrack'))
  if (error) throw new Error(error)
})

ipcMain.handle(IPC.getLang, () => getLang())

ipcMain.handle(IPC.setLang, async (_event, lang: unknown) => {
  if (!isLang(lang)) return getLang()
  setLang(lang)
  await savePrefs({ lang }).catch((error) => console.error(error))
  await store.refreshDocs().catch((error) => console.error(error))
  return lang
})

ipcMain.handle(IPC.copy, (_event, text: unknown) => {
  clipboard.writeText(typeof text === 'string' ? text : '')
})

if (!app.requestSingleInstanceLock()) {
  app.quit()
} else {
  if (process.platform !== 'darwin') Menu.setApplicationMenu(null)
  app.setName('AiTrack')
  if (process.platform === 'win32') app.setAppUserModelId('app.aitrack.desktop')

  app.on('second-instance', () => {
    if (!win) return
    if (win.isMinimized()) win.restore()
    win.focus()
  })

  app.whenReady().then(async () => {
    setLang((await loadPrefs()).lang)
    createWindow()
    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow()
    })
  })

  app.on('window-all-closed', () => {
    app.quit()
  })
}
