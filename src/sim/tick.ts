import { runProduction } from "./away"
import { playerShielded } from "./raid"
import { isColonySite } from "./catalog"
import { BELT_CUTTER } from "./content/examples"
import { bombard, claimFallenColony, isFleetShip, stepLocalFight } from "./combat/encounter"
import { foundOutpost } from "./empire/generate"
import { catchPlayerFollow } from "./empire/strategic"
import { combatHull, resolveShot } from "./combat/volley"
import { deriveDesign } from "./ships/design"
import {
  COLONY_COST,
  JUMP_PADDING,
  SCOUT_COST,
  SCOUT_TIME,
  SURVEY_PADDING,
  YARD_PADDING,
  PAD_RADIUS,
  bodyPosition,
  distance,
  findBody,
  gatesFor,
  homeBody,
  homeSystemName,
  inRange,
  playerShip
} from "./space"
import type { BodyState, Intent, ShipState, UniverseState } from "./types"

function pushLog(state: UniverseState, text: string): void {
  state.log.unshift(text)
  if (state.log.length > 4) state.log.length = 4
}

function integrate(ship: ShipState, dt: number): void {
  ship.x += Math.sin(ship.heading) * ship.speed * dt
  ship.z += Math.cos(ship.heading) * ship.speed * dt
}

function steerToward(ship: ShipState, x: number, z: number, dt: number, stopAt: number): void {
  const dx = x - ship.x
  const dz = z - ship.z
  const gap = Math.hypot(dx, dz)
  const desired = Math.atan2(dx, dz)
  let delta = desired - ship.heading
  while (delta > Math.PI) delta -= Math.PI * 2
  while (delta < -Math.PI) delta += Math.PI * 2
  const step = Math.max(-1.4 * dt, Math.min(1.4 * dt, delta))
  ship.heading += step
  const targetSpeed = gap < stopAt ? 0 : 12
  const accel = targetSpeed > ship.speed ? 10 : 16
  if (ship.speed < targetSpeed) ship.speed = Math.min(targetSpeed, ship.speed + accel * dt)
  else ship.speed = Math.max(targetSpeed, ship.speed - accel * dt)
}

function autopilot(state: UniverseState, ship: ShipState, dt: number): void {
  if (ship.standing === "hold") {
    ship.speed = Math.max(0, ship.speed - 18 * dt)
    integrate(ship, dt)
    return
  }
  if (ship.standing === "patrol") {
    ship.heading += 0.35 * dt
    ship.speed += (10 - ship.speed) * Math.min(1, dt * 2)
    integrate(ship, dt)
    return
  }
  const home = homeBody(state)
  let target = home
  let bestMinerals = home.surveyed ? home.minerals : -1
  for (const body of state.bodies) {
    if (!body.surveyed) continue
    if (!isColonySite(body.kind) && body.kind !== "asteroid-belt") continue
    if (body.minerals > bestMinerals) {
      bestMinerals = body.minerals
      target = body
    }
  }
  const position = bodyPosition(target, state.universeSeconds)
  steerToward(ship, position.x, position.z, dt, target.radius + 14)
  integrate(ship, dt)
}

function keepOffSurfaces(state: UniverseState, ship: ShipState): void {
  const starGap = Math.hypot(ship.x, ship.z)
  const starMin = state.star.radius + 6
  if (starGap < starMin && starGap > 0.001) {
    ship.x = (ship.x / starGap) * starMin
    ship.z = (ship.z / starGap) * starMin
  }
  for (const body of state.bodies) {
    if (body.kind === "asteroid-belt") continue
    const position = bodyPosition(body, state.universeSeconds)
    const gap = distance(ship.x, ship.z, position.x, position.z)
    const min = body.radius + 1.5
    if (gap < min && gap > 0.001) {
      const scale = min / gap
      ship.x = position.x + (ship.x - position.x) * scale
      ship.z = position.z + (ship.z - position.z) * scale
    }
  }
}

function isColonyPad(state: UniverseState, body: BodyState): boolean {
  if (body.colony) return true
  return state.empires.some((empire) => empire.colonies.some((colony) => colony.systemId === state.currentSystemId && colony.bodyId === body.id))
}

function playerOwns(state: UniverseState, bodyId: string): boolean {
  return state.empires.find((empire) => empire.isPlayer)?.colonies.some((colony) => colony.systemId === state.currentSystemId && colony.bodyId === bodyId) ?? false
}

function ensureLedger(body: BodyState): void {
  if (body.colony) return
  body.colony = { industry: 0, ratePerMinute: 0, habitatHp: 80, habitatMax: 80, garrison: 2, build: null }
}

function tryYard(state: UniverseState): void {
  if (state.view === "yard") {
    state.view = "helm"
    pads.delete(state)
    pushLog(state, "Back aboard Long Watch.")
    return
  }
  const selected = findBody(state, state.selectedId)
  const pad =
    selected && isColonyPad(state, selected) && inRange(state, selected, YARD_PADDING)
      ? selected
      : (state.bodies.find((body) => isColonyPad(state, body) && inRange(state, body, YARD_PADDING)) ?? null)
  if (!pad) {
    const home = homeBody(state)
    const here = state.bodies.some((body) => body.id === home.id)
    pushLog(state, here ? `Too far from ${home.name} to set down.` : `The yard is in the ${homeSystemName(state)} system.`)
    return
  }
  ensureLedger(pad)
  state.view = "yard"
  state.selectedId = pad.id
  pads.delete(state)
  pushLog(state, `Set down on the ${pad.name} pad.`)
}

interface PadTrooper {
  hp: number
  cooldown: number
}

const pads = new WeakMap<UniverseState, PadTrooper>()
const TROOPER_HP = 8

function pawn(id: string, name: string, faction: ShipState["faction"], x: number, z: number, heading: number, hp: number): ShipState {
  return {
    id,
    name,
    hull: faction === "player" ? "starter" : "pirate",
    faction,
    x,
    z,
    heading,
    speed: 0,
    standing: "hold",
    hp,
    hpMax: Math.max(1, hp),
    shield: 0,
    shieldMax: 0,
    armor: 0,
    cooldown: 0
  }
}

function leavePad(state: UniverseState): void {
  pads.delete(state)
  state.view = "helm"
}

function groundGun() {
  const design = deriveDesign(BELT_CUTTER, [])
  const weapon = design.weapons[0]
  if (weapon) weapon.profile = { ...weapon.profile, damage: Math.max(1, Math.floor(weapon.profile.damage / 2)) }
  return design
}

function launchSpareBoat(state: UniverseState): void {
  const player = playerShip(state)
  player.hp = player.hpMax
  player.speed = 0
  const pad = state.bodies.find((body) => body.colony) ?? state.bodies[1]
  if (pad) {
    const spot = bodyPosition(pad, state.universeSeconds)
    player.x = spot.x + pad.radius + 12
    player.z = spot.z
  }
  pushLog(state, "The hull fails. A spare boat launches over the nearest colony.")
}

/** Push the ship just past yard range. The pad fight keeps going; the guns do not. */
function driveOff(state: UniverseState, body: BodyState): void {
  const ship = playerShip(state)
  const at = bodyPosition(body, state.universeSeconds)
  let dx = ship.x - at.x
  let dz = ship.z - at.z
  const gap = Math.hypot(dx, dz)
  if (gap < 0.001) {
    dx = 1
    dz = 0
  }
  const limit = body.radius + YARD_PADDING + 1
  const scale = limit / (gap < 0.001 ? 1 : gap)
  ship.x = at.x + dx * scale
  ship.z = at.z + dz * scale
  ship.speed = 0
}

function rakeOrbit(state: UniverseState, body: BodyState): void {
  if (playerShielded(state)) return
  const ship = playerShip(state)
  const gunner = pawn("garrison", "Garrison", "pirate", 0, 0, 0, 8)
  const hull = pawn("orbit", ship.name, "player", 0, 8, Math.PI, ship.hp)
  hull.hpMax = Math.max(1, ship.hpMax)
  hull.shield = ship.shield
  hull.shieldMax = ship.shieldMax
  hull.armor = ship.armor
  const before = ship.hp
  resolveShot(gunner, hull, groundGun(), 1, 1)
  ship.hp = Math.max(0, hull.hp)
  ship.shield = Math.max(0, hull.shield)
  ship.armor = Math.max(0, hull.armor)
  if (ship.hp <= 0) {
    launchSpareBoat(state)
    return
  }
  if (ship.hp < before) {
    driveOff(state, body)
    pushLog(state, "Pad guns drive the ship off.")
  }
}

/** One trooper on an unowned pad. Own yards do not fight. */
export function stepPadRaid(state: UniverseState, step: number): void {
  if (state.view !== "yard" || !state.tutorialDone) return
  const body = findBody(state, state.selectedId)
  if (!body?.colony || playerOwns(state, body.id)) {
    pads.delete(state)
    return
  }
  if (body.colony.habitatHp <= 0) {
    claimFallenColony(state)
    leavePad(state)
    pushLog(state, "Back aboard Long Watch.")
    return
  }
  let trooper = pads.get(state)
  if (!trooper) {
    trooper = { hp: TROOPER_HP, cooldown: 0 }
    pads.set(state, trooper)
  }
  trooper.cooldown -= step
  if (trooper.cooldown > 0) return
  trooper.cooldown = 0.45
  const design = deriveDesign(state.fitting, state.research.known)
  const gun = design.valid && design.weapons.length > 0 ? design : deriveDesign(BELT_CUTTER, [])
  const heading = state.yardHeading
  const aheadX = state.yardX + Math.sin(heading) * 8
  const aheadZ = state.yardZ + Math.cos(heading) * 8
  const garrison = body.colony.garrison
  const quiet = playerShielded(state)
  const attacker = pawn("trooper", "Trooper", "player", state.yardX, state.yardZ, heading, trooper.hp)
  if (!quiet && garrison > 0) {
    const defender = pawn("garrison", "Garrison", "pirate", aheadX, aheadZ, heading + Math.PI, garrison * 4)
    resolveShot(attacker, defender, gun, state.race.shipAttack, 1)
    body.colony.garrison = Math.max(0, Math.ceil(defender.hp / 4))
  } else if (!quiet) {
    const defender = pawn("habitat", body.name, "pirate", aheadX, aheadZ, heading + Math.PI, body.colony.habitatHp)
    resolveShot(attacker, defender, gun, state.race.shipAttack, 1)
    body.colony.habitatHp = Math.max(0, defender.hp)
  }
  if (!quiet && garrison > 0) {
    const reply = pawn("garrison", "Garrison", "pirate", aheadX, aheadZ, heading + Math.PI, garrison)
    const soldier = pawn("trooper", "Trooper", "player", state.yardX, state.yardZ, heading, trooper.hp)
    const landed = resolveShot(reply, soldier, deriveDesign(BELT_CUTTER, []), 1, 1)
    trooper.hp = Math.max(0, soldier.hp)
    if ((landed === "hit" || landed === "kill") && inRange(state, body, YARD_PADDING)) rakeOrbit(state, body)
  } else if (!quiet) {
    trooper.hp = Math.max(0, trooper.hp - 2)
  }
  if (trooper.hp <= 0) {
    leavePad(state)
    pushLog(state, "The trooper falls. You are back aboard.")
    return
  }
  if (body.colony.habitatHp <= 0) {
    claimFallenColony(state)
    leavePad(state)
    pushLog(state, "Back aboard Long Watch.")
  }
}

function headingError(ship: ShipState, x: number, z: number): number {
  const desired = Math.atan2(x - ship.x, z - ship.z)
  let delta = desired - ship.heading
  while (delta > Math.PI) delta -= Math.PI * 2
  while (delta < -Math.PI) delta += Math.PI * 2
  return delta
}

function commitSystem(state: UniverseState): void {
  const system = state.catalog.find((entry) => entry.id === state.currentSystemId)
  if (!system) return
  system.bodies = state.bodies
  system.star = state.star
  system.name = state.systemName
  system.ships = state.ships.filter((ship) => ship.id !== state.playerShipId && !isFleetShip(ship.id))
}

function jump(state: UniverseState): void {
  if (!state.tutorialDone) {
    pushLog(state, "Finish the briefing before you take a lane.")
    return
  }
  const ship = playerShip(state)
  const gates = gatesFor(state)
  const selected = state.selectedId?.startsWith("gate:") ? state.selectedId.slice(5) : null
  const gate =
    gates.find((entry) => entry.id === selected && distance(ship.x, ship.z, entry.x, entry.z) <= JUMP_PADDING) ??
    gates.find((entry) => distance(ship.x, ship.z, entry.x, entry.z) <= JUMP_PADDING)
  if (!gate) {
    pushLog(state, "Fly to a rim lane, then jump.")
    return
  }
  const target = state.catalog.find((entry) => entry.id === gate.id)
  if (!target) return
  const fromId = state.currentSystemId
  commitSystem(state)
  state.currentSystemId = target.id
  const playerEmpire = state.empires.find((empire) => empire.isPlayer)
  if (playerEmpire) catchPlayerFollow(playerEmpire, state.currentSystemId)
  state.systemName = target.name
  state.star = target.star
  state.bodies = target.bodies
  state.ships = [...target.ships, ship]
  const arrival = gatesFor(state).find((entry) => entry.id === fromId) ?? gatesFor(state)[0]
  if (arrival) {
    ship.x = arrival.x
    ship.z = arrival.z
    ship.heading = Math.atan2(-arrival.x, -arrival.z)
  }
  ship.speed = 6
  state.view = "helm"
  state.selectedId = "star"
  pushLog(state, `Lane opened. You are in the ${target.name} system.`)
}

function pirateThink(state: UniverseState, pirate: ShipState, dt: number): void {
  const player = playerShip(state)
  pirate.cooldown = Math.max(0, pirate.cooldown - dt)
  if (!state.tutorialDone) {
    pirate.speed = Math.max(0, pirate.speed - 10 * dt)
    integrate(pirate, dt)
    return
  }
  const gap = distance(pirate.x, pirate.z, player.x, player.z)
  if (gap < 110) steerToward(pirate, player.x, player.z, dt, 18)
  else {
    pirate.heading += 0.2 * dt
    pirate.speed += (8 - pirate.speed) * Math.min(1, dt)
  }
  integrate(pirate, dt)
  if (gap < 80 && pirate.cooldown <= 0 && state.view !== "yard") {
    const shot = resolveShot(pirate, player, deriveDesign(BELT_CUTTER, []), 1, 1)
    if (shot === "kill") pushLog(state, `${pirate.name} breaks ${player.name}.`)
    else if (shot === "hit") pushLog(state, `${pirate.name} rakes ${player.name}.`)
  }
}

function playerFire(state: UniverseState, dt: number): void {
  const player = playerShip(state)
  player.cooldown = Math.max(0, player.cooldown - dt)
  if (state.view === "yard" || player.cooldown > 0) return
  const design = deriveDesign(state.fitting, state.research.known)
  let target: ShipState | null = null
  let best = Infinity
  for (const ship of state.ships) {
    if (ship.faction !== "pirate" || ship.hp <= 0 || isFleetShip(ship.id)) continue
    const gap = distance(player.x, player.z, ship.x, ship.z)
    if (gap < best) {
      target = ship
      best = gap
    }
  }
  if (!target) return
  const shot = resolveShot(player, target, design, state.race.shipAttack, state.race.shipDefense)
  if (shot === "miss") return
  if (target.hp <= 0) {
    const killed = target.name
    state.ships = state.ships.filter((ship) => ship.id !== target!.id)
    pushLog(state, `${killed} breaks apart.`)
  } else {
    pushLog(state, `${player.name} hits ${target.name}.`)
  }
}

/** Colony ways on every world. The player ship stays where it is. */
function growSurfaceColonies(state: UniverseState, step: number): void {
  for (const system of state.catalog) {
    for (const body of system.bodies) {
      const colony = body.colony
      if (!colony) continue
      colony.industry += (colony.ratePerMinute / 60) * step
      if (!colony.build) continue
      colony.build.progress += step
      if (colony.build.progress < colony.build.time) continue
      colony.build = null
      const spot = bodyPosition(body, state.universeSeconds)
      const fitted = deriveDesign(state.fitting, state.research.known)
      const hull = fitted.valid ? combatHull(fitted, state.race.shipDefense) : { hp: 40, hpMax: 40, shield: 0, shieldMax: 0, armor: 0 }
      const scout: ShipState = {
        id: `scout-${system.id}`,
        name: `${system.name} Scout`,
        hull: "scout",
        faction: "player",
        x: spot.x - body.radius - 8,
        z: spot.z + 6,
        heading: 0.4,
        speed: 0,
        standing: "hold",
        hp: hull.hp,
        hpMax: hull.hpMax,
        shield: hull.shield,
        shieldMax: hull.shieldMax,
        armor: hull.armor,
        cooldown: 0
      }
      if (system.id === state.currentSystemId) state.ships.push(scout)
      else system.ships.push(scout)
      pushLog(state, `${scout.name} slipped its moorings.`)
    }
  }
}

/** After the briefing, pause keeps colony, research, and CPU clocks and holds the ship and the fight. */
export function tickPause(state: UniverseState, dt: number): void {
  if (!state.tutorialDone) return
  const step = Math.max(0, Math.min(dt, 0.05))
  if (step <= 0) return
  state.universeSeconds += step
  runProduction(state, step)
  growSurfaceColonies(state, step)
}

/** Star chart and standings use the pause clock. The ship stays put, and the fight does not resolve. */
export function tickChart(state: UniverseState, dt: number): void {
  tickPause(state, dt)
}

export function tick(state: UniverseState, dt: number, intent: Intent): void {
  const step = Math.max(0, Math.min(dt, 0.05))
  state.universeSeconds += step

  if (intent.selectId !== undefined) state.selectedId = intent.selectId

  if (intent.toggleMap) {
    if (state.view === "yard") state.view = "map"
    else if (state.view === "map") state.view = "helm"
    else state.view = "map"
  }

  if (intent.toggleYard) tryYard(state)
  if (intent.jump) jump(state)

  if (intent.standing && state.view !== "yard") {
    const ship = playerShip(state)
    ship.standing = intent.standing
    const label = intent.standing === "hold" ? "Hold" : intent.standing === "patrol" ? "Patrol" : "Mine"
    pushLog(state, `${ship.name} set to ${label.toLowerCase()}.`)
  } else if (intent.standing) {
    playerShip(state).standing = intent.standing
    pushLog(state, `Standing order: ${intent.standing}.`)
  }

  const home = homeBody(state)
  const scoutExists = state.catalog.some((system) => system.ships.some((ship) => ship.hull === "scout")) || state.ships.some((ship) => ship.hull === "scout")
  if (intent.queueScout) {
    if (scoutExists) pushLog(state, "A scout is already commissioned.")
    else if (home.colony!.build) pushLog(state, "The yard is already laying a hull.")
    else if (home.colony!.industry < SCOUT_COST) pushLog(state, `Need ${SCOUT_COST} industry.`)
    else {
      home.colony!.industry -= SCOUT_COST
      home.colony!.build = { hull: "scout", progress: 0, time: SCOUT_TIME }
      pushLog(state, `Scout laid down on the ways at ${home.name}.`)
    }
  }

  if (intent.colonize) {
    const site = findBody(state, state.selectedId)
    if (!site) pushLog(state, "Select a surveyed world to colonize.")
    else if (!site.surveyed) pushLog(state, `Survey ${site.name} first.`)
    else if (!isColonySite(site.kind)) pushLog(state, `${site.name} is not a colony site.`)
    else if (site.colony) pushLog(state, `${site.name} already has a colony.`)
    else if (!inRange(state, site, SURVEY_PADDING)) pushLog(state, `Close with ${site.name} to found a colony.`)
    else if (home.colony!.industry < COLONY_COST) pushLog(state, `Need ${COLONY_COST} industry from ${home.name}.`)
    else {
      home.colony!.industry -= COLONY_COST
      site.colony = { industry: 0, ratePerMinute: 14, habitatHp: 80, habitatMax: 80, garrison: 2, build: null }
      const ruler = state.empires.find((empire) => empire.isPlayer)
      if (ruler) foundOutpost(ruler, state.currentSystemId, site.id)
      pushLog(state, `Colony founded on ${site.name}.`)
    }
  }

  if (intent.bombard && state.tutorialDone) bombard(state)

  if (intent.survey) {
    const body = findBody(state, state.selectedId)
    if (!body) pushLog(state, "Select a world to survey.")
    else if (body.surveyed) pushLog(state, `${body.name} is already on the sheet.`)
    else if (!inRange(state, body, SURVEY_PADDING)) pushLog(state, `Close with ${body.name} to survey it.`)
    else {
      body.surveyed = true
      state.lastSurveyedId = body.id
      pushLog(state, `Survey filed for ${body.name}.`)
    }
  }

  runProduction(state, step)
  growSurfaceColonies(state, step)

  const driving = state.view !== "yard" && (Math.abs(intent.thrust) > 0 || Math.abs(intent.turn) > 0)
  for (const ship of state.ships) {
    const isPlayer = ship.id === state.playerShipId
    if (isFleetShip(ship.id)) continue
    if (ship.faction === "pirate") {
      pirateThink(state, ship, step)
    } else if (isPlayer && driving) {
      ship.heading += intent.turn * 1.7 * step
      if (intent.thrust >= 0) ship.speed = Math.min(26, ship.speed + intent.thrust * 24 * step)
      else ship.speed = Math.max(0, ship.speed + intent.thrust * 36 * step)
      integrate(ship, step)
    } else {
      autopilot(state, ship, step)
    }
    keepOffSurfaces(state, ship)
  }

  stepLocalFight(state, step, intent.fire)
  if (intent.fire) playerFire(state, step)
  else playerShip(state).cooldown = Math.max(0, playerShip(state).cooldown - step)

  if (playerShip(state).hp <= 0) launchSpareBoat(state)
  commitSystem(state)

  if (state.view === "yard") stepPadRaid(state, step)
  if (state.view === "yard") {
    state.yardHeading += intent.turn * 1.8 * step
    if (intent.thrust !== 0) {
      const distanceStep = intent.thrust * 14 * step
      state.yardX += Math.sin(state.yardHeading) * distanceStep
      state.yardZ += Math.cos(state.yardHeading) * distanceStep
      const gap = Math.hypot(state.yardX, state.yardZ)
      if (gap > PAD_RADIUS) {
        state.yardX = (state.yardX / gap) * PAD_RADIUS
        state.yardZ = (state.yardZ / gap) * PAD_RADIUS
      }
    }
  }
}
