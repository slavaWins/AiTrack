import type { Lang } from './i18n'
import type { MovePayload, RecentProject, StateEvent, StatusDraft, StatusId, StatusPatch } from './types'

export interface AiTrackApi {
  getState(): Promise<StateEvent>
  pickFolder(): Promise<void>
  openProject(path: string): Promise<void>
  closeProject(): Promise<void>
  listRecent(): Promise<RecentProject[]>
  forgetRecent(path: string): Promise<RecentProject[]>
  createTask(status: StatusId, title: string): Promise<void>
  updateTask(status: StatusId, id: string, patch: { title?: string; description?: string }): Promise<void>
  setPollAnswer(status: StatusId, id: string, key: string, answer: boolean | string | null): Promise<void>
  deleteTask(status: StatusId, id: string): Promise<void>
  moveTask(payload: MovePayload): Promise<void>
  updateStatus(status: StatusId, patch: StatusPatch): Promise<void>
  moveStatus(status: StatusId, beforeId: StatusId | null): Promise<void>
  addStatus(draft: StatusDraft): Promise<void>
  deleteStatus(status: StatusId): Promise<void>
  reveal(): Promise<void>
  copyText(text: string): Promise<void>
  getLang(): Promise<Lang>
  setLang(lang: Lang): Promise<Lang>
  onState(cb: (event: StateEvent) => void): () => void
}
