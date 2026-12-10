/// <reference types="vite/client" />

import type { AiTrackApi } from '../../../shared/api'

declare global {
  interface Window {
    aitrack: AiTrackApi
  }
}

export {}
