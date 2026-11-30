import type { Empire } from "../domain"
import type { BodyKind } from "../types"
import { PRESET_RACES, raceById } from "../content/races"
import { POINT_FRIGATE } from "../content/examples"
import { hashString, mulberry32 } from "../rng"
import { blankResearch } from "../research/engine"
import { seedBatteryJob, seedYardJob, yardEmpire } from "./strategic"

export interface EmpireBody {
  id: string
  kind: BodyKind
  minerals: number
  habitability: number
  radius: number
}

export interface EmpireSystem {
  id: string
  name: string
  bodies: EmpireBody[]
}

function pickHome(system: EmpireSystem, bias: BodyKind): EmpireBody | null {
  const ranked = [...system.bodies].sort((a, b) => {
    const aBias = a.kind === bias ? 1 : 0
    const bBias = b.kind === bias ? 1 : 0
    if (aBias !== bBias) return bBias - aBias
    return b.habitability - a.habitability || a.id.localeCompare(b.id)
  })
  return ranked[0] ?? null
}

/** A world the player founds keeps its own stockpile and queue. */
export function foundOutpost(empire: Empire, systemId: string, bodyId: string): void {
  if (empire.colonies.some((colony) => colony.systemId === systemId && colony.bodyId === bodyId)) return
  empire.colonies.push({
    id: `${empire.id}:${bodyId}`,
    bodyId,
    systemId,
    ownerId: empire.id,
    population: 2,
    maxPopulation: 6,
    allocation: { food: 0.25, industry: 0.5, research: 0.25 },
    stockpile: { food: 0, industry: 0, research: 0 },
    pollution: 0,
    morale: 1,
    buildings: [],
    queue: [],
    treasury: 0
  })
}

function found(empire: Empire, system: EmpireSystem, bias: BodyKind): void {
  const home = pickHome(system, bias)
  empire.colonies.push({
    id: `${empire.id}:${home?.id ?? system.id}`,
    bodyId: home?.id ?? system.id,
    systemId: system.id,
    ownerId: empire.id,
    population: 4,
    maxPopulation: 8,
    allocation: { food: 0.25, industry: 0.5, research: 0.25 },
    stockpile: { food: 2, industry: 0, research: 0 },
    pollution: 0,
    morale: 1,
    buildings: [],
    queue: [],
    treasury: 0
  })
}

export function generateEmpires(seed: string, systems: readonly EmpireSystem[], playerRaceId: string): Empire[] {
  const rng = mulberry32(hashString(`${seed}:empires`))
  const ordered = [...systems]
  const playerSystem = ordered.find((system) => system.id === "home-system") ?? ordered[0]
  if (!playerSystem) return []
  const playerRace = raceById(playerRaceId) ?? PRESET_RACES[0]!
  const taken = new Set<string>([playerSystem.id])
  const empires: Empire[] = []
  const player: Empire = {
    id: "player",
    name: playerRace.name,
    raceId: playerRace.id,
    isPlayer: true,
    personality: playerRace.personality,
    research: blankResearch(),
    treasury: 0,
    colonies: [],
    designs: [{ ...POINT_FRIGATE, parts: POINT_FRIGATE.parts.map((part) => ({ ...part })) }],
    fleets: []
  }
  found(player, playerSystem, playerRace.homeBias)
  empires.push(player)

  const cpuRaces = PRESET_RACES.filter((race) => race.id !== playerRace.id)
  for (let i = cpuRaces.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1))
    const swap = cpuRaces[i]!
    cpuRaces[i] = cpuRaces[j]!
    cpuRaces[j] = swap
  }
  for (const race of cpuRaces) {
    const system = ordered.find((entry) => !taken.has(entry.id))
    if (!system) break
    taken.add(system.id)
    const empire: Empire = {
      id: race.id,
      name: race.name,
      raceId: race.id,
      isPlayer: false,
      personality: race.personality,
      research: blankResearch(),
      treasury: 0,
      colonies: [],
      designs: [{ ...POINT_FRIGATE, id: `${race.id}-frigate`, parts: POINT_FRIGATE.parts.map((part) => ({ ...part })) }],
      fleets: []
    }
    found(empire, system, race.homeBias)
    empire.fleets.push({
      id: `${empire.id}-fleet`,
      empireId: empire.id,
      systemId: system.id,
      ships: [{ designId: empire.designs[0]?.id ?? "frigate", count: 1 }],
      order: "defend",
      targetSystemId: null,
      elapsed: 0
    })
    empires.push(empire)
  }
  const yard = yardEmpire(empires)
  for (const empire of empires) {
    if (empire.isPlayer) continue
    if (yard && empire.id === yard.id) seedYardJob(empire)
    else seedBatteryJob(empire)
  }
  return empires
}
