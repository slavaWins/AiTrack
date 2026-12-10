import { contextBridge, ipcRenderer } from 'electron'
import type { AiTrackApi } from '../../shared/api'
import { IPC } from '../../shared/ipc'
import type { MovePayload, StateEvent, StatusDraft, StatusId, StatusPatch } from '../../shared/types'

const api: AiTrackApi = {
  getState: () => ipcRenderer.invoke(IPC.current),
  pickFolder: () => ipcRenderer.invoke(IPC.pick),
  openProject: (folder) => ipcRenderer.invoke(IPC.open, folder),
  closeProject: () => ipcRenderer.invoke(IPC.close),
  listRecent: () => ipcRenderer.invoke(IPC.recent),
  forgetRecent: (folder) => ipcRenderer.invoke(IPC.forget, folder),
  createTask: (status, title) => ipcRenderer.invoke(IPC.create, status, title),
  updateTask: (status, id, patch) => ipcRenderer.invoke(IPC.update, status, id, patch),
  setPollAnswer: (status, id, key, answer) => ipcRenderer.invoke(IPC.poll, status, id, key, answer),
  deleteTask: (status, id) => ipcRenderer.invoke(IPC.delete, status, id),
  moveTask: (payload: MovePayload) => ipcRenderer.invoke(IPC.move, payload),
  updateStatus: (status: StatusId, patch: StatusPatch) => ipcRenderer.invoke(IPC.updateStatus, status, patch),
  moveStatus: (status: StatusId, beforeId: StatusId | null) => ipcRenderer.invoke(IPC.moveStatus, status, beforeId),
  addStatus: (draft: StatusDraft) => ipcRenderer.invoke(IPC.addStatus, draft),
  deleteStatus: (status: StatusId) => ipcRenderer.invoke(IPC.deleteStatus, status),
  reveal: () => ipcRenderer.invoke(IPC.reveal),
  copyText: (text: string) => ipcRenderer.invoke(IPC.copy, text),
  getLang: () => ipcRenderer.invoke(IPC.getLang),
  setLang: (lang) => ipcRenderer.invoke(IPC.setLang, lang),
  onState: (cb) => {
    const listener = (_event: unknown, state: StateEvent) => cb(state)
    ipcRenderer.on(IPC.state, listener)
    return () => ipcRenderer.removeListener(IPC.state, listener)
  }
}

contextBridge.exposeInMainWorld('aitrack', api)
