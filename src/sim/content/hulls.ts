import type { HullDef } from "../domain"

export const HULLS: readonly HullDef[] = [
  { id: "frigate", name: "Frigate", space: 24, command: 1, structure: 48, evasion: 8, turn: 2.1, mass: 8, cost: 20, techId: null },
  { id: "destroyer", name: "Destroyer", space: 42, command: 2, structure: 90, evasion: 6, turn: 1.6, mass: 16, cost: 45, techId: "construction-reinforced-hull" },
  { id: "cruiser", name: "Cruiser", space: 84, command: 3, structure: 170, evasion: 4, turn: 1.15, mass: 32, cost: 110, techId: "construction-heavy-armor" },
  { id: "battleship", name: "Battleship", space: 150, command: 4, structure: 300, evasion: 3, turn: 0.75, mass: 60, cost: 240, techId: "construction-damage-control" },
  { id: "titan", name: "Titan", space: 230, command: 6, structure: 500, evasion: 2, turn: 0.48, mass: 110, cost: 480, techId: "construction-titan" },
  { id: "doom-star", name: "Doom Star", space: 340, command: 8, structure: 760, evasion: 1, turn: 0.3, mass: 200, cost: 900, techId: "construction-doom-star" }
]

export function hullById(id: string): HullDef | null {
  return HULLS.find((hull) => hull.id === id) ?? null
}
