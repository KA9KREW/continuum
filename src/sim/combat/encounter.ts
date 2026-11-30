import { RAIDER } from "../content/examples"
import { raceById } from "../content/races"
import type { Empire, Fleet } from "../domain"
import { hashString } from "../rng"
import { deriveDesign } from "../ships/design"
import { playerShip } from "../space"
import type { ShipState, UniverseState } from "../types"
import type { BattleShip, BattleState, DesignStats } from "../domain"
import { createBattle, stepBattle } from "./battle"
import { combatHull } from "./volley"

const RAIDER_TECH = ["chemistry-nuclear-missile", "construction-missile-base"]

interface LocalFight {
  fleetId: string
  battle: BattleState
  killed: string[]
  announced: boolean
}

const fights = new WeakMap<UniverseState, LocalFight>()

export function isFleetShip(id: string): boolean {
  return id.startsWith("fleet-") || id.startsWith("mate-")
}

function pushLog(state: UniverseState, text: string): void {
  state.log.unshift(text)
  if (state.log.length > 4) state.log.length = 4
}

function designFor(empire: Empire): DesignStats {
  const draft = empire.designs[0]
  const fitted = draft ? deriveDesign(draft, empire.research.known) : null
  const projectile = fitted?.weapons.some((weapon) => weapon.profile.mode === "missile" || weapon.profile.mode === "torpedo")
  if (fitted?.valid && projectile && fitted.pd) return fitted
  return deriveDesign(RAIDER, RAIDER_TECH)
}

function hostile(state: UniverseState): { empire: Empire; fleet: Fleet } | null {
  for (const empire of state.empires) {
    if (empire.isPlayer) continue
    const outbound = state.relations.find((entry) => entry.from === empire.id && entry.to === "player")
    const inbound = state.relations.find((entry) => entry.from === "player" && entry.to === empire.id)
    const war = outbound?.stance === "war" || inbound?.stance === "war"
    for (const fleet of empire.fleets) {
      if (fleet.systemId !== state.currentSystemId) continue
      const striking = fleet.order === "raid" || fleet.order === "invade"
      if (war || striking) return { empire, fleet }
    }
  }
  return null
}

function clearShips(state: UniverseState): void {
  if (!state.ships.some((ship) => isFleetShip(ship.id))) return
  state.ships = state.ships.filter((ship) => !isFleetShip(ship.id))
}

function endFight(state: UniverseState): void {
  fights.delete(state)
  clearShips(state)
}

export function releaseContact(state: UniverseState, fleetId: string): void {
  const fight = fights.get(state)
  if (fight?.fleetId === fleetId) endFight(state)
  if (!state.ships.some((ship) => ship.id.startsWith(`fleet-${fleetId}-`))) return
  state.ships = state.ships.filter((ship) => !ship.id.startsWith(`fleet-${fleetId}-`))
}

function ensureSquadron(state: UniverseState, empire: Empire, fleet: Fleet, killed: readonly string[]): DesignStats {
  const design = designFor(empire)
  const race = raceById(empire.raceId)
  const defense = race?.shipDefense ?? 1
  const hull = combatHull(design, defense)
  const count = Math.max(1, fleet.ships.reduce((total, group) => total + group.count, 0))
  const player = playerShip(state)
  const angle = player.heading + Math.PI * 0.5
  const reach = 180
  for (let index = 0; index < count; index++) {
    const id = `fleet-${fleet.id}-${index}`
    if (killed.includes(id) || state.ships.some((ship) => ship.id === id)) continue
    const ship: ShipState = {
      id,
      name: `${empire.name} Squadron`,
      hull: "pirate",
      faction: "pirate",
      x: player.x + Math.sin(angle) * reach + index * 22,
      z: player.z + Math.cos(angle) * reach,
      heading: Math.atan2(player.x - (player.x + Math.sin(angle) * reach), player.z - (player.z + Math.cos(angle) * reach)),
      speed: 0,
      standing: "hold",
      hp: hull.hp,
      hpMax: hull.hpMax,
      shield: hull.shield,
      shieldMax: hull.shieldMax,
      armor: hull.armor,
      cooldown: 0
    }
    state.ships.push(ship)
  }
  return design
}

function shipIds(fleet: Fleet, killed: readonly string[]): string[] {
  const count = Math.max(1, fleet.ships.reduce((total, group) => total + group.count, 0))
  const ids: string[] = []
  for (let index = 0; index < count; index++) {
    const id = `fleet-${fleet.id}-${index}`
    if (!killed.includes(id)) ids.push(id)
  }
  return ids
}

function adopt(battleShip: BattleShip, world: ShipState): void {
  battleShip.x = world.x
  battleShip.z = world.z
  battleShip.heading = world.heading
  battleShip.structure = world.hp
  battleShip.structureMax = Math.max(1, world.hpMax)
  battleShip.shield = world.shield
  battleShip.shieldMax = world.shieldMax
  battleShip.armor = world.armor
  battleShip.armorMax = Math.max(battleShip.armorMax, world.armor)
  battleShip.alive = world.hp > 0
}

function ensureFollowing(state: UniverseState, killed: readonly string[]): string[] {
  const empire = state.empires.find((entry) => entry.isPlayer)
  const fleet = empire?.fleets.find((entry) => entry.posture === "follow" && entry.systemId === state.currentSystemId)
  const count = fleet?.ships.reduce((total, group) => total + group.count, 0) ?? 0
  if (!fleet || count <= 0) {
    if (state.ships.some((ship) => ship.id.startsWith("mate-"))) state.ships = state.ships.filter((ship) => !ship.id.startsWith("mate-"))
    return []
  }
  const design = deriveDesign(state.fitting, state.research.known)
  if (!design.valid) return []
  const hull = combatHull(design, state.race.shipDefense)
  const player = playerShip(state)
  const ids: string[] = []
  for (let index = 0; index < count; index++) {
    const id = `mate-${fleet.id}-${index}`
    if (killed.includes(id)) continue
    ids.push(id)
    if (state.ships.some((ship) => ship.id === id)) continue
    const angle = player.heading - Math.PI * 0.5
    state.ships.push({
      id,
      name: state.fitting.name,
      hull: "starter",
      faction: "player",
      x: player.x + Math.sin(angle) * (42 + index * 18),
      z: player.z + Math.cos(angle) * (42 + index * 18),
      heading: player.heading,
      speed: 0,
      standing: "hold",
      hp: hull.hp,
      hpMax: hull.hpMax,
      shield: hull.shield,
      shieldMax: hull.shieldMax,
      armor: hull.armor,
      cooldown: 0
    })
    pushLog(state, `${state.fitting.name} joins the fight.`)
  }
  return ids
}

function ensureBattle(state: UniverseState, empire: Empire, fleet: Fleet, design: DesignStats, killed: readonly string[], mates: readonly string[]): BattleState {
  const wanted = [state.playerShipId, ...shipIds(fleet, killed), ...mates]
  const existing = fights.get(state)
  const present = new Set(existing?.battle.ships.map((ship) => ship.id) ?? [])
  const aliveFit = existing?.battle.ships.filter((ship) => ship.alive).every((ship) => wanted.includes(ship.id)) ?? false
  const matesFit = mates.every((id) => present.has(id))
  if (existing && existing.fleetId === fleet.id && aliveFit && matesFit) return existing.battle
  const player = playerShip(state)
  const playerDesign = deriveDesign(state.fitting, state.research.known)
  const fitted = playerDesign.valid && playerDesign.weapons.length > 0 ? playerDesign : design
  const mateDesign = playerDesign.valid ? playerDesign : fitted
  const race = raceById(empire.raceId)
  const spawns = [
    {
      id: player.id,
      name: player.name,
      empireId: "player",
      x: player.x,
      z: player.z,
      heading: player.heading,
      design: fitted,
      shipAttack: state.race.shipAttack,
      shipDefense: state.race.shipDefense
    },
    ...state.ships.filter((ship) => ship.id.startsWith(`fleet-${fleet.id}-`) && !killed.includes(ship.id)).map((ship) => ({
      id: ship.id,
      name: ship.name,
      empireId: empire.id,
      x: ship.x,
      z: ship.z,
      heading: ship.heading,
      design,
      shipAttack: race?.shipAttack ?? 1,
      shipDefense: race?.shipDefense ?? 1
    })),
    ...state.ships.filter((ship) => mates.includes(ship.id)).map((ship) => ({
      id: ship.id,
      name: ship.name,
      empireId: "player",
      x: ship.x,
      z: ship.z,
      heading: ship.heading,
      design: mateDesign,
      shipAttack: state.race.shipAttack,
      shipDefense: state.race.shipDefense
    }))
  ]
  const battle = createBattle(hashString(fleet.id), spawns)
  for (const battleShip of battle.ships) {
    const world = battleShip.id === player.id ? player : state.ships.find((ship) => ship.id === battleShip.id)
    if (world) adopt(battleShip, world)
  }
  const fight: LocalFight = { fleetId: fleet.id, battle, killed: [...killed], announced: existing?.fleetId === fleet.id ? existing.announced : false }
  fights.set(state, fight)
  return battle
}

function withdraw(state: UniverseState, empire: Empire, fleet: Fleet, destroyed: boolean): void {
  const home = empire.colonies[0]?.systemId
  fleet.order = "defend"
  fleet.targetSystemId = null
  fleet.elapsed = 0
  if (home) fleet.systemId = home
  pushLog(state, destroyed ? `${empire.name} Squadron is destroyed. The fleet leaves the system.` : `${empire.name} Squadron falls back. The fleet leaves the system.`)
  endFight(state)
}

/** One hostile squadron in this system, resolved with the battle step. Other systems are left alone. */
export function stepLocalFight(state: UniverseState, dt: number, playerFiring: boolean): void {
  if (!state.tutorialDone) {
    endFight(state)
    return
  }
  if (state.view === "yard") return
  const threat = hostile(state)
  if (!threat) {
    endFight(state)
    return
  }
  const fight = fights.get(state)
  const killed = fight?.fleetId === threat.fleet.id ? fight.killed : []
  const design = ensureSquadron(state, threat.empire, threat.fleet, killed)
  const mates = ensureFollowing(state, killed)
  if (!fights.get(state)?.announced) {
    pushLog(state, `${threat.empire.name} Squadron is in the ${state.systemName} system.`)
  }
  const battle = ensureBattle(state, threat.empire, threat.fleet, design, killed, mates)
  const current = fights.get(state)
  if (current) current.announced = true
  const player = playerShip(state)
  const pose = { x: player.x, z: player.z, heading: player.heading }
  for (const battleShip of battle.ships) {
    const world = battleShip.id === player.id ? player : state.ships.find((ship) => ship.id === battleShip.id)
    if (!world) continue
    battleShip.x = world.x
    battleShip.z = world.z
    battleShip.heading = world.heading
  }
  stepBattle(
    battle,
    [{ shipId: player.id, order: playerFiring ? { kind: "attack", targetId: null } : { kind: "hold" } }],
    dt
  )
  const intercept = battle.log.find((entry) => entry.kind === "pd")
  if (intercept && !state.log.some((line) => line.includes("intercepts"))) pushLog(state, intercept.text)
  const playerBattle = battle.ships.find((ship) => ship.id === player.id)
  if (playerBattle) {
    playerBattle.x = pose.x
    playerBattle.z = pose.z
    playerBattle.heading = pose.heading
    player.hp = Math.max(0, playerBattle.structure)
    player.shield = Math.max(0, playerBattle.shield)
    player.armor = Math.max(0, playerBattle.armor)
  }
  const gone: string[] = []
  for (const battleShip of battle.ships) {
    if (battleShip.id === player.id) continue
    const world = state.ships.find((ship) => ship.id === battleShip.id)
    if (!world) continue
    world.x = battleShip.x
    world.z = battleShip.z
    world.heading = battleShip.heading
    world.speed = battleShip.speed
    world.hp = Math.max(0, battleShip.structure)
    world.shield = Math.max(0, battleShip.shield)
    world.armor = Math.max(0, battleShip.armor)
    if (!battleShip.alive) gone.push(battleShip.id)
  }
  if (current) {
    for (const id of gone) if (!current.killed.includes(id)) current.killed.push(id)
  }
  state.ships = state.ships.filter((ship) => !isFleetShip(ship.id) || ship.hp > 0)
  const hostiles = battle.ships.filter((ship) => ship.empireId !== "player")
  const living = hostiles.filter((ship) => ship.alive)
  const fallingBack = living.length > 0 && living.every((ship) => ship.order.kind === "retreat")
  if (living.length === 0 || fallingBack) {
    withdraw(state, threat.empire, threat.fleet, living.length === 0)
    return
  }
  if (player.hp <= 0) fights.delete(state)
}
