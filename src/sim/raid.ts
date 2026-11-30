import { formatElapsed } from "./away"
import type { UniverseState } from "./types"

/** Live commanders arm this long after leaving the seat. Tests may pass a shorter delay. */
export const ARM_DELAY_SECONDS = 15 * 60

export type RaidForce = "protected" | "open" | "clock"

export interface RaidStatus {
  status: "Protected" | "Arming" | "Open"
  reason: string
  shielded: boolean
}

export interface RaidClock {
  awaySince: number | null
  nowMs: number
  armDelaySeconds?: number
  force?: RaidForce
}

interface RaidSlice {
  nowMs?: number
  armDelaySeconds?: number
  force?: RaidForce
}

const slices = new WeakMap<UniverseState, RaidSlice>()

/** Tests pin the clock, the arm delay, or the whole window. The live game leaves this unset. */
export function setRaidSlice(state: UniverseState, slice: RaidSlice | null): void {
  if (!slice) slices.delete(state)
  else slices.set(state, slice)
}

function weekend(nowMs: number): boolean {
  const day = new Date(nowMs).getUTCDay()
  return day === 0 || day === 6
}

/**
 * Weekday raid shield for an away commander.
 * Saturday and Sunday UTC stay open. Monday 00:00 UTC protects again once the arm delay has already elapsed.
 * A force of protected or open ignores the clock. Returning to the seat is awaySince null, which is open unless forced.
 */
export function raidStatus(input: RaidClock): RaidStatus {
  if (input.force === "open") return { status: "Open", reason: "Forced open", shielded: false }
  if (input.force === "protected") return { status: "Protected", reason: "Weekday", shielded: true }
  if (input.awaySince == null) return { status: "Open", reason: "At the helm", shielded: false }
  if (weekend(input.nowMs)) return { status: "Open", reason: "Weekend", shielded: false }
  const delay = input.armDelaySeconds ?? ARM_DELAY_SECONDS
  const elapsed = Math.max(0, (input.nowMs - input.awaySince) / 1000)
  if (elapsed < delay) {
    return { status: "Arming", reason: `${formatElapsed(delay - elapsed)} remaining`, shielded: false }
  }
  return { status: "Protected", reason: "Weekday", shielded: true }
}

export function readRaid(state: UniverseState): RaidStatus {
  const slice = slices.get(state)
  return raidStatus({
    awaySince: state.awaySince,
    nowMs: slice?.nowMs ?? Date.now(),
    armDelaySeconds: slice?.armDelaySeconds,
    force: slice?.force ?? "clock"
  })
}

export function playerShielded(state: UniverseState): boolean {
  return readRaid(state).shielded
}

export function raidLine(state: UniverseState): string {
  const raid = readRaid(state)
  return `${raid.status}. ${raid.reason}`
}
