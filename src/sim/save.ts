import type { UniverseState } from "./types"

export const LIVE_SAVE_KEY = "continuum-save-v3"

export function loadSave(): UniverseState | null {
  try {
    const raw = localStorage.getItem(LIVE_SAVE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as UniverseState
    if (!parsed || parsed.seed == null || !parsed.bodies || !parsed.ships || !parsed.catalog || !parsed.currentSystemId) return null
    if (!parsed.race || !parsed.research || !parsed.fitting || !parsed.empires || !parsed.relations) return null
    if (typeof parsed.awaySince !== "number") parsed.awaySince = null
    delete parsed.offline
    return parsed
  } catch {
    return null
  }
}

export function writeSave(state: UniverseState, storage: { setItem(key: string, value: string): void } = localStorage): void {
  if (state.offline) return
  storage.setItem(LIVE_SAVE_KEY, JSON.stringify(state))
}

export function hasSave(): boolean {
  return localStorage.getItem(LIVE_SAVE_KEY) != null
}
