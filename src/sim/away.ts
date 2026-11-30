import { raceById } from "./content/races"
import { combatHull } from "./combat/volley"
import { stepEmpires } from "./empire/strategic"
import { deriveDesign } from "./ships/design"
import { bodyPosition, homeBody } from "./space"
import type { UniverseState } from "./types"

const SLICE_SECONDS = 30
const MAX_AWAY_SECONDS = 24 * 60 * 60

function sheetsFor(state: UniverseState) {
  const sheets = []
  for (const system of state.catalog) {
    for (const body of system.bodies) {
      sheets.push({
        systemId: system.id,
        bodyId: body.id,
        kind: body.kind,
        minerals: body.minerals,
        habitability: body.habitability,
        radius: body.radius
      })
    }
  }
  return sheets
}

function pushLog(state: UniverseState, text: string): void {
  state.log.unshift(text)
  if (state.log.length > 4) state.log.length = 4
}

/** Research, colony stockpiles, and paid yard jobs. Ships and the flight clock stay put. */
export function runProduction(state: UniverseState, step: number): void {
  if (step <= 0) return
  const home = homeBody(state)
  const playerEmpire = state.empires.find((empire) => empire.isPlayer)
  const queued = playerEmpire?.colonies[0]?.queue.map((job) => ({ ...job })) ?? []
  const stepped = stepEmpires(state.empires, state.relations, sheetsFor(state), step, (empire) => (empire.isPlayer ? state.race : raceById(empire.raceId)))
  state.empires = stepped.empires
  state.relations = stepped.relations
  const ruled = state.empires.find((empire) => empire.isPlayer)
  if (!ruled) return
  state.research = ruled.research
  const left = new Set(ruled.colonies[0]?.queue.map((job) => job.id) ?? [])
  for (const job of queued) {
    if (job.kind !== "ship" || left.has(job.id)) continue
    const spot = bodyPosition(home, state.universeSeconds)
    const fitted = deriveDesign(state.fitting, state.research.known)
    const hull = fitted.valid ? combatHull(fitted, state.race.shipDefense) : { hp: 40, hpMax: 40, shield: 0, shieldMax: 0, armor: 0 }
    state.ships.push({
      id: `laid-${Math.floor(state.universeSeconds)}-${state.ships.length}`,
      name: state.fitting.name,
      hull: "starter",
      faction: "player",
      x: spot.x + home.radius + 14,
      z: spot.z,
      heading: 0.2,
      speed: 0,
      standing: "hold",
      hp: hull.hp,
      hpMax: hull.hpMax,
      shield: hull.shield,
      shieldMax: hull.shieldMax,
      armor: hull.armor,
      cooldown: 0
    })
    pushLog(state, `${state.fitting.name} cleared the ${home.name} yard.`)
  }
}

export function advanceProduction(state: UniverseState, seconds: number): number {
  const total = Math.min(MAX_AWAY_SECONDS, Math.max(0, seconds))
  let left = total
  while (left > 0) {
    const step = Math.min(SLICE_SECONDS, left)
    runProduction(state, step)
    left -= step
  }
  if (total >= 1) pushLog(state, "Colonies and research kept working while you were away.")
  return total
}
