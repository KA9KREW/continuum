import type { UniverseState } from "./types"

const KEY = "continuum-save-v2"

export function loadSave(): UniverseState | null {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as UniverseState
    if (!parsed || parsed.seed == null || !parsed.bodies || !parsed.ships || !parsed.catalog || !parsed.currentSystemId) return null
    return parsed
  } catch {
    return null
  }
}

export function writeSave(state: UniverseState): void {
  localStorage.setItem(KEY, JSON.stringify(state))
}

export function hasSave(): boolean {
  return localStorage.getItem(KEY) != null
}
