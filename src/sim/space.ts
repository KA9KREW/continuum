import type { BodyState, UniverseState } from "./types"

export const AU = 70

export function bodyPosition(body: BodyState, time: number): { x: number; z: number } {
  const angle = body.phase + time * body.angularSpeed
  const radius = body.orbitAu * AU
  return { x: Math.cos(angle) * radius, z: Math.sin(angle) * radius }
}

export function distance(ax: number, az: number, bx: number, bz: number): number {
  return Math.hypot(ax - bx, az - bz)
}

export function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds))
  const hours = Math.floor(whole / 3600)
  const minutes = Math.floor((whole % 3600) / 60)
  const secs = whole % 60
  return [hours, minutes, secs].map((part) => String(part).padStart(2, "0")).join(":")
}

export function playerShip(state: UniverseState) {
  const ship = state.ships.find((entry) => entry.id === state.playerShipId)
  if (!ship) throw new Error("Player ship missing")
  return ship
}

export function homeBody(state: UniverseState): BodyState {
  for (const system of state.catalog) {
    const body = system.bodies.find((entry) => entry.id === state.homeBodyId)
    if (body?.colony) return body
  }
  const fallback = state.bodies.find((entry) => entry.id === state.homeBodyId)
  if (fallback?.colony) return fallback
  throw new Error("Home colony missing")
}

export function homeSystemName(state: UniverseState): string {
  return state.catalog.find((system) => system.bodies.some((body) => body.id === state.homeBodyId))?.name ?? state.systemName
}

export interface Gate {
  id: string
  name: string
  x: number
  z: number
}

export function gatesFor(state: UniverseState): Gate[] {
  const others = state.catalog.filter((system) => system.id !== state.currentSystemId)
  const radius = 10.2 * AU
  return others.map((system, index) => {
    const angle = (index / Math.max(1, others.length)) * Math.PI * 2 + 0.5
    return { id: system.id, name: system.name, x: Math.cos(angle) * radius, z: Math.sin(angle) * radius }
  })
}

export function findBody(state: UniverseState, id: string | null): BodyState | null {
  if (!id) return null
  return state.bodies.find((entry) => entry.id === id) ?? null
}

export function nearestUnsurveyed(state: UniverseState): BodyState | null {
  const ship = playerShip(state)
  let best: BodyState | null = null
  let bestDistance = Infinity
  for (const body of state.bodies) {
    if (body.surveyed) continue
    const position = bodyPosition(body, state.universeSeconds)
    const gap = distance(ship.x, ship.z, position.x, position.z)
    if (gap < bestDistance) {
      best = body
      bestDistance = gap
    }
  }
  return best
}

export function inRange(state: UniverseState, body: BodyState, padding: number): boolean {
  const ship = playerShip(state)
  const position = bodyPosition(body, state.universeSeconds)
  return distance(ship.x, ship.z, position.x, position.z) <= body.radius + padding
}

export const SCOUT_COST = 30
export const SCOUT_TIME = 18
export const COLONY_COST = 25
export const SURVEY_PADDING = 16
export const YARD_PADDING = 18
export const PAD_RADIUS = 36
export const JUMP_PADDING = 32
