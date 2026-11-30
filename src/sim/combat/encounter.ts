import { COMPONENTS } from "../content/components"
import { BELT_CUTTER, RAIDER } from "../content/examples"
import { hullById } from "../content/hulls"
import { raceById } from "../content/races"
import type { ColonyEconomy, Empire, Fleet } from "../domain"
import { hashString } from "../rng"
import { deriveDesign } from "../ships/design"
import { SURVEY_PADDING, YARD_PADDING, inRange, playerShip } from "../space"
import type { BodyState, ColonyState, ShipState, UniverseState } from "../types"
import type { BattleShip, BattleState, DesignStats } from "../domain"
import { foundOutpost } from "../empire/generate"
import { playerShielded } from "../raid"
import { createBattle, stepBattle } from "./battle"
import { combatHull } from "./volley"

const RAIDER_TECH = ["chemistry-nuclear-missile", "construction-missile-base"]

/** The design the battle step fires. Weapons come from the seated ship when a fitting has been committed. */
function seatedDesign(state: UniverseState, fallback: DesignStats): DesignStats {
  const derived = deriveDesign(state.fitting, state.research.known)
  const base = derived.valid && derived.weapons.length > 0 ? derived : fallback
  const mounted = playerShip(state).weapons
  if (!mounted?.length) return base
  return { ...base, weapons: mounted.map((weapon) => ({ componentId: weapon.componentId, profile: { ...weapon.profile } })) }
}

interface Mate {
  id: string
  fleetId: string
  designId: string
}

interface LocalFight {
  fleetId: string
  battle: BattleState
  killed: string[]
  announced: boolean
  mates: Mate[]
  lostMates: string[]
  batteryDown: boolean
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

function builtDesign(state: UniverseState, designId: string): { draftName: string; design: DesignStats } {
  const empire = state.empires.find((entry) => entry.isPlayer)
  const drafts = [state.fitting, ...(empire?.designs ?? [])]
  const draft = drafts.find((entry) => entry.hullId === designId || entry.id === designId) ?? {
    id: designId,
    name: hullById(designId)?.name ?? designId,
    hullId: designId,
    parts: []
  }
  return { draftName: draft.name, design: deriveDesign(draft, state.research.known) }
}

function followerRoster(state: UniverseState, fight: LocalFight | undefined): Mate[] {
  if (fight && fight.mates.length > 0) return fight.mates
  const empire = state.empires.find((entry) => entry.isPlayer)
  if (!empire) return []
  const mates: Mate[] = []
  for (const fleet of empire.fleets) {
    if (fleet.posture !== "follow" || fleet.systemId !== state.currentSystemId) continue
    let index = 0
    for (const group of fleet.ships) {
      for (let count = 0; count < group.count; count++) {
        mates.push({ id: `mate-${fleet.id}-${index}`, fleetId: fleet.id, designId: group.designId })
        index += 1
      }
    }
  }
  return mates
}

function ensureFollowing(state: UniverseState, fight: LocalFight | undefined): Mate[] {
  const roster = followerRoster(state, fight)
  if (roster.length === 0) {
    if (state.ships.some((ship) => ship.id.startsWith("mate-"))) state.ships = state.ships.filter((ship) => !ship.id.startsWith("mate-"))
    return []
  }
  const lost = fight?.lostMates ?? []
  const player = playerShip(state)
  roster.forEach((mate, index) => {
    if (lost.includes(mate.id) || state.ships.some((ship) => ship.id === mate.id)) return
    const built = builtDesign(state, mate.designId)
    const hull = combatHull(built.design, state.race.shipDefense)
    const angle = player.heading - Math.PI * 0.5
    state.ships.push({
      id: mate.id,
      name: built.draftName,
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
    pushLog(state, `${built.draftName} joins the fight.`)
  })
  return roster
}

function removeHull(state: UniverseState, fleetId: string, designId: string): void {
  const empire = state.empires.find((entry) => entry.isPlayer)
  const fleet = empire?.fleets.find((entry) => entry.id === fleetId)
  if (!empire || !fleet) return
  const group = fleet.ships.find((ship) => ship.designId === designId)
  if (!group) return
  group.count -= 1
  const name = hullById(designId)?.name ?? designId
  if (group.count <= 0) fleet.ships = fleet.ships.filter((ship) => ship.designId !== designId)
  if (fleet.ships.length === 0) empire.fleets = empire.fleets.filter((entry) => entry.id !== fleet.id)
  pushLog(state, `${name} is lost.`)
}

const BATTERY_ID = "battery-home"
const COVER = 320

function cover(design: DesignStats, damage: number): DesignStats {
  for (const weapon of design.weapons) {
    weapon.profile.arc = Math.PI * 2
    weapon.profile.range = COVER
    weapon.profile.damage = damage
  }
  design.speed = 0
  design.accel = 0
  design.turn = 0
  return design
}

function colonyBody(state: UniverseState, colony: { systemId: string; bodyId: string }) {
  for (const system of state.catalog) {
    if (system.id !== colony.systemId) continue
    const body = system.bodies.find((entry) => entry.id === colony.bodyId)
    if (body) return body
  }
  if (state.currentSystemId === colony.systemId) return state.bodies.find((entry) => entry.id === colony.bodyId) ?? null
  return null
}

interface ArmedBattery {
  name: string
  design: DesignStats
  empireId: string
}

function missileBattery(bases: number, known: readonly string[] = []): DesignStats {
  const laser = COMPONENTS.find((entry) => entry.techId === "physics-laser-cannon" && entry.kind === "weapon") ?? null
  const fusion = COMPONENTS.find((entry) => entry.techId === "physics-fusion-beam" && entry.kind === "weapon") ?? null
  const wantLaser = laser != null && laser.techId != null && known.includes(laser.techId)
  const wantFusion = fusion != null && fusion.techId != null && known.includes(fusion.techId)
  const parts = [
    { slot: "gun", componentId: "nuclear-missile" },
    ...(wantLaser && laser ? [{ slot: "beam", componentId: laser.id }] : []),
    ...(wantFusion && fusion ? [{ slot: "beam-b", componentId: fusion.id }] : [])
  ]
  const techs = [
    "chemistry-nuclear-missile",
    ...(wantLaser && laser?.techId ? [laser.techId] : []),
    ...(wantFusion && fusion?.techId ? [fusion.techId] : [])
  ]
  let design = deriveDesign({ id: "battery", name: "Missile Base", hullId: "frigate", parts }, techs)
  if (!design.valid) {
    design = deriveDesign(
      { id: "battery", name: "Missile Base", hullId: "frigate", parts: [{ slot: "gun", componentId: "nuclear-missile" }] },
      ["chemistry-nuclear-missile"]
    )
  }
  const laserId = laser && design.weapons.some((weapon) => weapon.componentId === laser.id) ? laser.id : null
  const laserProfile = laser?.weapon ? { ...laser.weapon } : null
  const fusionId = fusion && design.weapons.some((weapon) => weapon.componentId === fusion.id) ? fusion.id : null
  const fusionProfile = fusion?.weapon ? { ...fusion.weapon } : null
  cover(design, 20)
  if (laserId && laserProfile) {
    const mounted = design.weapons.find((weapon) => weapon.componentId === laserId)
    if (mounted) mounted.profile = laserProfile
  }
  if (fusionId && fusionProfile) {
    const mounted = design.weapons.find((weapon) => weapon.componentId === fusionId)
    if (mounted) mounted.profile = fusionProfile
  }
  design.structure = 48 * bases
  return design
}

/** Missile base if the player colony in this system finished one. Otherwise that colony's garrison. */
function homeBattery(state: UniverseState): ArmedBattery | null {
  const colony = state.empires.find((entry) => entry.isPlayer)?.colonies.find((entry) => entry.systemId === state.currentSystemId)
  if (!colony) return null
  const bases = colony.buildings.find((entry) => entry.id === "missile-base")?.count ?? 0
  if (bases > 0) return { name: "Missile Base", design: missileBattery(bases), empireId: "player" }
  const garrison = colonyBody(state, colony)?.colony?.garrison ?? 0
  if (garrison <= 0) return null
  const design = cover(
    deriveDesign(
      { id: "battery", name: "Garrison", hullId: "frigate", parts: [{ slot: "gun", componentId: "neutron-blaster" }] },
      ["physics-neutron-blaster"]
    ),
    6
  )
  design.structure = 8 + garrison * 4
  return { name: "Garrison", design, empireId: "player" }
}

/** A finished missile base on a CPU colony in this system. An unfinished base does not fire. */
function cpuBattery(state: UniverseState): ArmedBattery | null {
  for (const empire of state.empires) {
    if (empire.isPlayer) continue
    const colony = empire.colonies.find((entry) => entry.systemId === state.currentSystemId)
    if (!colony) continue
    const bases = colony.buildings.find((entry) => entry.id === "missile-base")?.count ?? 0
    if (bases <= 0) continue
    return { name: "Missile Base", design: missileBattery(bases, empire.research.known), empireId: empire.id }
  }
  return null
}

function fightBattery(state: UniverseState): ArmedBattery | null {
  return homeBattery(state) ?? cpuBattery(state)
}

function ensureBattle(state: UniverseState, empire: Empire, fleet: Fleet, design: DesignStats, killed: readonly string[], mates: readonly Mate[]): BattleState {
  const existing = fights.get(state)
  const lost = existing?.lostMates ?? []
  const mateIds = mates.filter((mate) => !lost.includes(mate.id)).map((mate) => mate.id)
  const battery = existing?.batteryDown ? null : fightBattery(state)
  const wanted = [state.playerShipId, ...shipIds(fleet, killed), ...mateIds, ...(battery ? [BATTERY_ID] : [])]
  const present = new Set(existing?.battle.ships.map((ship) => ship.id) ?? [])
  const aliveFit = existing?.battle.ships.filter((ship) => ship.alive).every((ship) => wanted.includes(ship.id)) ?? false
  const matesFit = mateIds.every((id) => present.has(id))
  const armed = existing?.battle.ships.find((ship) => ship.id === BATTERY_ID && ship.alive)
  const haveBattery = Boolean(armed)
  const sameSide = (armed?.empireId ?? null) === (battery?.empireId ?? null)
  if (existing && existing.fleetId === fleet.id && aliveFit && matesFit && haveBattery === Boolean(battery) && sameSide) return existing.battle
  const player = playerShip(state)
  const fitted = seatedDesign(state, design)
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
    ...state.ships.filter((ship) => mateIds.includes(ship.id)).map((ship) => {
      const mate = mates.find((entry) => entry.id === ship.id)
      const built = builtDesign(state, mate?.designId ?? ship.hull)
      return {
        id: ship.id,
        name: ship.name,
        empireId: "player",
        x: ship.x,
        z: ship.z,
        heading: ship.heading,
        design: built.design,
        shipAttack: state.race.shipAttack,
        shipDefense: state.race.shipDefense
      }
    }),
    ...(battery
      ? [
          {
            id: BATTERY_ID,
            name: battery.name,
            empireId: battery.empireId,
            x: player.x,
            z: player.z,
            heading: player.heading,
            design: battery.design,
            shipAttack: 1,
            shipDefense: 1
          }
        ]
      : [])
  ]
  const battle = createBattle(hashString(fleet.id), spawns)
  const mounted = battle.ships.find((ship) => ship.id === BATTERY_ID)
  if (mounted) {
    mounted.maxSpeed = 0
    mounted.accel = 0
    mounted.turnRate = 0
    mounted.speed = 0
  }
  for (const battleShip of battle.ships) {
    const world = battleShip.id === player.id ? player : state.ships.find((ship) => ship.id === battleShip.id)
    if (world) adopt(battleShip, world)
  }
  const fight: LocalFight = {
    fleetId: fleet.id,
    battle,
    killed: [...killed],
    announced: existing?.fleetId === fleet.id ? existing.announced : false,
    mates: [...mates],
    lostMates: existing?.fleetId === fleet.id ? [...existing.lostMates] : [],
    batteryDown: existing?.fleetId === fleet.id ? existing.batteryDown : false
  }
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

const BELT_FIGHT = "belt"

function beltPirates(state: UniverseState): ShipState[] {
  return state.ships.filter((ship) => ship.faction === "pirate" && ship.hp > 0 && !isFleetShip(ship.id))
}

function ensureBeltBattle(state: UniverseState, pirates: readonly ShipState[], mates: readonly Mate[]): BattleState {
  const existing = fights.get(state)
  const lost = existing?.fleetId === BELT_FIGHT ? existing.lostMates : []
  const mateIds = mates.filter((mate) => !lost.includes(mate.id)).map((mate) => mate.id)
  const wanted = [state.playerShipId, ...pirates.map((ship) => ship.id), ...mateIds].sort()
  const aliveIds = (existing?.battle.ships.filter((ship) => ship.alive).map((ship) => ship.id) ?? []).sort()
  const same =
    existing?.fleetId === BELT_FIGHT &&
    wanted.length === aliveIds.length &&
    wanted.every((id, index) => id === aliveIds[index])
  if (existing && same) return existing.battle
  const player = playerShip(state)
  const cutter = deriveDesign(BELT_CUTTER, [])
  const fitted = seatedDesign(state, cutter)
  const battle = createBattle(hashString(`${state.seed}:belt:${state.currentSystemId}`), [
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
    ...pirates.map((pirate) => ({
      id: pirate.id,
      name: pirate.name,
      empireId: "pirate",
      x: pirate.x,
      z: pirate.z,
      heading: pirate.heading,
      design: cutter,
      shipAttack: 1,
      shipDefense: 1
    })),
    ...state.ships.filter((ship) => mateIds.includes(ship.id)).map((ship) => {
      const mate = mates.find((entry) => entry.id === ship.id)
      const built = builtDesign(state, mate?.designId ?? ship.hull)
      return {
        id: ship.id,
        name: ship.name,
        empireId: "player",
        x: ship.x,
        z: ship.z,
        heading: ship.heading,
        design: built.design,
        shipAttack: state.race.shipAttack,
        shipDefense: state.race.shipDefense
      }
    })
  ])
  for (const battleShip of battle.ships) {
    const world = battleShip.id === player.id ? player : state.ships.find((ship) => ship.id === battleShip.id)
    if (world) adopt(battleShip, world)
  }
  fights.set(state, {
    fleetId: BELT_FIGHT,
    battle,
    killed: [],
    announced: false,
    mates: [...mates],
    lostMates: [...lost],
    batteryDown: false
  })
  return battle
}

/** Belt cutters shoot through the same battle step when no squadron is in system. */
function stepBelt(state: UniverseState, dt: number, playerFiring: boolean): void {
  const pirates = beltPirates(state)
  if (pirates.length === 0) {
    if (fights.get(state)?.fleetId === BELT_FIGHT) endFight(state)
    return
  }
  const beltFight = fights.get(state)?.fleetId === BELT_FIGHT ? fights.get(state) : undefined
  const mates = ensureFollowing(state, beltFight)
  const battle = ensureBeltBattle(state, pirates, mates)
  battle.shieldPlayer = playerShielded(state)
  const player = playerShip(state)
  const pose = { x: player.x, z: player.z, heading: player.heading }
  const piratePoses = new Map(pirates.map((ship) => [ship.id, { x: ship.x, z: ship.z, heading: ship.heading, speed: ship.speed }]))
  for (const battleShip of battle.ships) {
    const world = battleShip.id === player.id ? player : pirates.find((ship) => ship.id === battleShip.id)
    if (!world) continue
    battleShip.x = world.x
    battleShip.z = world.z
    battleShip.heading = world.heading
  }
  stepBattle(battle, [{ shipId: player.id, order: playerFiring ? { kind: "attack", targetId: null } : { kind: "hold" } }], dt)
  const fresh = battle.log.filter((entry) => entry.time >= battle.time - 0.0001)
  for (const entry of fresh) {
    if (entry.kind === "hit" || entry.kind === "destroy") pushLog(state, entry.text)
  }
  const playerBattle = battle.ships.find((ship) => ship.id === player.id)
  if (playerBattle) {
    playerBattle.x = pose.x
    playerBattle.z = pose.z
    playerBattle.heading = pose.heading
    player.hp = Math.max(0, playerBattle.structure)
    player.shield = Math.max(0, playerBattle.shield)
    player.armor = Math.max(0, playerBattle.armor)
  }
  const dead: string[] = []
  for (const pirate of pirates) {
    const battleShip = battle.ships.find((ship) => ship.id === pirate.id)
    const stored = piratePoses.get(pirate.id)
    if (stored) {
      pirate.x = stored.x
      pirate.z = stored.z
      pirate.heading = stored.heading
      pirate.speed = stored.speed
    }
    if (!battleShip) continue
    pirate.hp = Math.max(0, battleShip.structure)
    pirate.shield = Math.max(0, battleShip.shield)
    pirate.armor = Math.max(0, battleShip.armor)
    if (!battleShip.alive) dead.push(pirate.id)
  }
  const current = fights.get(state)
  for (const battleShip of battle.ships) {
    if (!battleShip.id.startsWith("mate-")) continue
    const world = state.ships.find((ship) => ship.id === battleShip.id)
    if (world) {
      world.hp = Math.max(0, battleShip.structure)
      world.shield = Math.max(0, battleShip.shield)
      world.armor = Math.max(0, battleShip.armor)
    }
    if (!battleShip.alive && current && !current.lostMates.includes(battleShip.id)) {
      current.lostMates.push(battleShip.id)
      const mate = current.mates.find((entry) => entry.id === battleShip.id)
      if (mate) removeHull(state, mate.fleetId, mate.designId)
    }
  }
  if (dead.length > 0) state.ships = state.ships.filter((ship) => !dead.includes(ship.id))
  state.ships = state.ships.filter((ship) => !ship.id.startsWith("mate-") || ship.hp > 0)
  if (battle.outcome || dead.length === pirates.length) endFight(state)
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
    stepBelt(state, dt, playerFiring)
    return
  }
  const fight = fights.get(state)
  const sameFight = fight?.fleetId === threat.fleet.id ? fight : undefined
  const killed = sameFight ? sameFight.killed : []
  const design = ensureSquadron(state, threat.empire, threat.fleet, killed)
  const mates = ensureFollowing(state, sameFight)
  if (!fights.get(state)?.announced) {
    pushLog(state, `${threat.empire.name} Squadron is in the ${state.systemName} system.`)
  }
  const battle = ensureBattle(state, threat.empire, threat.fleet, design, killed, mates)
  battle.shieldPlayer = playerShielded(state)
  const current = fights.get(state)
  if (current) current.announced = true
  const player = playerShip(state)
  const pose = { x: player.x, z: player.z, heading: player.heading }
  const batteryShip = battle.ships.find((ship) => ship.id === BATTERY_ID)
  const batteryAnchor = batteryShip ? { x: batteryShip.x, z: batteryShip.z } : null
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
  if (batteryShip && batteryAnchor) {
    batteryShip.x = batteryAnchor.x
    batteryShip.z = batteryAnchor.z
    batteryShip.speed = 0
    if (!batteryShip.alive && current && !current.batteryDown) {
      current.batteryDown = true
      persistBatteryLoss(state, batteryShip.empireId)
    }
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
    if (!battleShip.alive && battleShip.id.startsWith("mate-")) {
      if (current && !current.lostMates.includes(battleShip.id)) {
        current.lostMates.push(battleShip.id)
        const mate = current.mates.find((entry) => entry.id === battleShip.id)
        if (mate) removeHull(state, mate.fleetId, mate.designId)
      }
      continue
    }
    if (!battleShip.alive) gone.push(battleShip.id)
  }
  if (current) {
    for (const id of gone) if (!current.killed.includes(id)) current.killed.push(id)
  }
  state.ships = state.ships.filter((ship) => !isFleetShip(ship.id) || ship.hp > 0)
  claimFallenColony(state)
  const hostiles = battle.ships.filter((ship) => ship.empireId !== "player")
  const living = hostiles.filter((ship) => ship.alive)
  const fallingBack = living.length > 0 && living.every((ship) => ship.order.kind === "retreat")
  if (living.length === 0 || fallingBack) {
    withdraw(state, threat.empire, threat.fleet, living.length === 0)
    return
  }
  if (player.hp <= 0) fights.delete(state)
}

function persistBatteryLoss(state: UniverseState, empireId: string): void {
  const colony = state.empires.find((entry) => entry.id === empireId)?.colonies.find((entry) => entry.systemId === state.currentSystemId)
  if (!colony) return
  const base = colony.buildings.find((entry) => entry.id === "missile-base")
  if (base && base.count > 0) {
    colony.buildings = colony.buildings.filter((entry) => entry.id !== "missile-base")
    return
  }
  const body = colonyBody(state, colony)
  if (body?.colony) body.colony.garrison = 0
}

function atWar(state: UniverseState, empireId: string): boolean {
  const outbound = state.relations.find((entry) => entry.from === "player" && entry.to === empireId)
  const inbound = state.relations.find((entry) => entry.from === empireId && entry.to === "player")
  return outbound?.stance === "war" || inbound?.stance === "war"
}

function ownedColony(state: UniverseState, body: BodyState): { empire: Empire; colony: ColonyEconomy } | null {
  for (const empire of state.empires) {
    if (empire.isPlayer) continue
    const colony = empire.colonies.find((entry) => entry.systemId === state.currentSystemId && entry.bodyId === body.id)
    if (colony) return { empire, colony }
  }
  return null
}

function colonyArms(colony: ColonyEconomy, body: BodyState, known: readonly string[] = []): ArmedBattery | null {
  const bases = colony.buildings.find((entry) => entry.id === "missile-base")?.count ?? 0
  if (bases > 0) return { name: "Missile Base", design: missileBattery(bases, known), empireId: colony.ownerId }
  const garrison = body.colony?.garrison ?? 0
  if (garrison <= 0) return null
  const design = cover(
    deriveDesign(
      { id: "battery", name: "Garrison", hullId: "frigate", parts: [{ slot: "gun", componentId: "neutron-blaster" }] },
      ["physics-neutron-blaster"]
    ),
    6
  )
  design.structure = 8 + garrison * 4
  return { name: "Garrison", design, empireId: colony.ownerId }
}

function habitatLedger(body: BodyState): ColonyState {
  if (!body.colony) {
    body.colony = { industry: 0, ratePerMinute: 0, habitatHp: 80, habitatMax: 80, garrison: 0, build: null }
  }
  return body.colony
}

function habitatDesign(hitPoints: number): DesignStats {
  const design = missileBattery(1)
  design.weapons = []
  design.pd = null
  design.structure = hitPoints
  design.shield = 0
  design.shieldRegen = 0
  design.armor = 0
  design.evasion = 0
  return design
}

/** One connecting shot from the player's fitting. Stops when that shot lands. */
function volley(state: UniverseState, empireId: string, design: DesignStats, name: string): { structure: number; alive: boolean } {
  const player = playerShip(state)
  const fitted = seatedDesign(state, deriveDesign(state.fitting, state.research.known))
  const battle = createBattle(hashString(`${state.seed}:bombard:${empireId}:${name}`), [
    {
      id: player.id,
      name: player.name,
      empireId: "player",
      x: 0,
      z: 0,
      heading: 0,
      design: fitted,
      shipAttack: state.race.shipAttack,
      shipDefense: state.race.shipDefense
    },
    {
      id: name === "Habitat" ? "habitat" : BATTERY_ID,
      name,
      empireId,
      x: 0,
      z: 12,
      heading: Math.PI,
      design,
      shipAttack: 1,
      shipDefense: 1
    }
  ])
  battle.shieldPlayer = playerShielded(state)
  const target = battle.ships[1]!
  target.maxSpeed = 0
  target.accel = 0
  target.turnRate = 0
  target.speed = 0
  target.order = { kind: "hold" }
  const started = target.structure
  for (let step = 0; step < 80 && target.alive && target.structure >= started - 0.001; step++) {
    stepBattle(battle, [{ shipId: player.id, order: { kind: "attack", targetId: target.id } }], 0.05)
    target.x = 0
    target.z = 12
    target.speed = 0
  }
  return { structure: Math.max(0, target.structure), alive: target.alive }
}

function playerHolds(state: UniverseState, body: BodyState): boolean {
  const player = state.empires.find((entry) => entry.isPlayer)
  return !!player?.colonies.some((colony) => colony.systemId === state.currentSystemId && colony.bodyId === body.id)
}

function ownColonyInRange(state: UniverseState, body: BodyState | undefined): boolean {
  if (!body?.colony || !state.tutorialDone || state.view !== "helm") return false
  if (!playerHolds(state, body)) return false
  return inRange(state, body, SURVEY_PADDING) || inRange(state, body, YARD_PADDING)
}

/** Selected hostile colony within survey or yard range. Own, neutral, and allied colonies are excluded. */
export function canBombard(state: UniverseState): boolean {
  if (!state.tutorialDone || state.view !== "helm") return false
  const body = state.bodies.find((entry) => entry.id === state.selectedId)
  if (!body) return false
  const owned = ownedColony(state, body)
  if (!owned || !atWar(state, owned.empire.id)) return false
  return inRange(state, body, SURVEY_PADDING) || inRange(state, body, YARD_PADDING)
}

/** One volley against an armed battery, then habitat if that battery is down or destroyed by the volley. */
export function bombard(state: UniverseState): void {
  const body = state.bodies.find((entry) => entry.id === state.selectedId)
  const own = ownColonyInRange(state, body)
  if (!canBombard(state) && !own) return
  if (!body) return
  const owned = own ? null : ownedColony(state, body)
  if (!own && !owned) return
  const fitted = deriveDesign(state.fitting, state.research.known)
  if (!fitted.valid || fitted.weapons.length === 0) {
    pushLog(state, "The fitting has no gun for a bombardment.")
    return
  }
  if (playerShielded(state)) {
    pushLog(state, "Raid protection holds. The guns stay silent.")
    return
  }
  const ledger = habitatLedger(body)
  if (own) {
    const habitat = volley(state, "pirate", habitatDesign(Math.max(1, ledger.habitatHp)), "Habitat")
    ledger.habitatHp = Math.min(ledger.habitatHp, habitat.structure)
    pushLog(state, `Bombardment hits the ${body.name} habitat.`)
    return
  }
  if (!owned) return
  const arms = colonyArms(owned.colony, body, owned.empire.research.known)
  if (arms) {
    const struck = volley(state, owned.empire.id, arms.design, arms.name)
    if (struck.alive) {
      pushLog(state, `Bombardment strikes the ${owned.empire.name} battery at ${body.name}.`)
      return
    }
    persistBatteryLoss(state, owned.empire.id)
  }
  const habitat = volley(state, owned.empire.id, habitatDesign(Math.max(1, ledger.habitatHp)), "Habitat")
  ledger.habitatHp = Math.min(ledger.habitatHp, habitat.structure)
  if (ledger.habitatHp <= 0) claimFallenColony(state)
  pushLog(state, `Bombardment hits the ${body.name} habitat.`)
}

const LIVABLE_HABITAT = 20

/** Habitat at zero changes owner while the ship is in survey or yard range, or the fight that dropped it is still current. */
export function claimFallenColony(state: UniverseState): void {
  if (!state.tutorialDone) return
  const selected = state.bodies.find((entry) => entry.id === state.selectedId)
  const fallen =
    selected?.colony && selected.colony.habitatHp <= 0
      ? selected
      : fights.get(state)
        ? state.bodies.find((entry) => entry.colony && entry.colony.habitatHp <= 0) ?? null
        : null
  if (!fallen?.colony || fallen.colony.habitatHp > 0) return
  const owned = ownedColony(state, fallen)
  if (!owned || !atWar(state, owned.empire.id)) return
  const reached = inRange(state, fallen, SURVEY_PADDING) || inRange(state, fallen, YARD_PADDING)
  if (!reached && !fights.get(state)) return
  const player = state.empires.find((empire) => empire.isPlayer)
  if (!player) return
  owned.empire.colonies = owned.empire.colonies.filter((colony) => colony.id !== owned.colony.id)
  foundOutpost(player, state.currentSystemId, fallen.id)
  const taken = player.colonies.find((colony) => colony.systemId === state.currentSystemId && colony.bodyId === fallen.id)
  if (taken) {
    taken.queue = []
    taken.stockpile = { food: 0, industry: 0, research: 0 }
    taken.buildings = []
  }
  fallen.colony.habitatHp = Math.min(LIVABLE_HABITAT, fallen.colony.habitatMax > 0 ? fallen.colony.habitatMax : LIVABLE_HABITAT)
  if (fallen.colony.habitatHp < 1) fallen.colony.habitatHp = LIVABLE_HABITAT
  pushLog(state, `${fallen.name} is yours.`)
}

/** Weapon components on the empire's built combatant in the current fight. The battery wins over a squadron hull. */
export function combatantMounts(state: UniverseState, empireId: string): string[] {
  const ships = fights.get(state)?.battle.ships.filter((ship) => ship.empireId === empireId && ship.alive) ?? []
  const built = ships.find((ship) => ship.id === BATTERY_ID) ?? ships[0]
  return built?.mounts.map((mount) => mount.componentId) ?? []
}

/** The home colony's battery, if this fight is in the home system and the battery is still up. */
export function colonyBattery(state: UniverseState): { id: string; empireId: string } | null {
  const ship = fights.get(state)?.battle.ships.find((entry) => entry.id === BATTERY_ID && entry.alive)
  if (!ship) return null
  return { id: ship.id, empireId: ship.empireId }
}
