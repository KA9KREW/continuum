import type { BattleCommand, BattleShip, BattleSpawn, BattleState, HitSpec, Projectile, WeaponProfile } from "../domain"
import { stepRng } from "../rng"
import { clamp } from "../math"
import { chooseOrders } from "./ai"

function angleDiff(from: number, to: number): number {
  let delta = to - from
  while (delta > Math.PI) delta -= Math.PI * 2
  while (delta < -Math.PI) delta += Math.PI * 2
  return delta
}

function roll(state: BattleState): number {
  const drawn = stepRng(state.rng)
  state.rng = drawn.next
  return drawn.value
}

function log(state: BattleState, event: BattleState["log"][number]): void {
  state.log.unshift(event)
  if (state.log.length > 40) state.log.length = 40
}

export function applyHit(ship: BattleShip, hit: HitSpec, rollValue: number): void {
  let remaining = hit.damage
  if (ship.shield > 0 && hit.shieldMod > 0 && remaining > 0) {
    const absorbed = Math.min(ship.shield, remaining * hit.shieldMod)
    ship.shield -= absorbed
    remaining -= absorbed / hit.shieldMod
  }
  if (remaining > 0 && ship.armor > 0) {
    const soak = Math.min(remaining, ship.armor * 0.25 * Math.max(0, hit.armorMod))
    ship.armor = Math.max(0, ship.armor - soak)
    remaining -= soak
  }
  if (remaining > 0) ship.structure -= remaining
  if (ship.structure <= 0) {
    ship.structure = 0
    ship.alive = false
    ship.speed = 0
    return
  }
  const open = ship.mounts.filter((mount) => !mount.disabled)
  if (remaining > 0 && rollValue < 0.25 && open.length > 0) {
    const mount = open[Math.floor(rollValue * open.length) % open.length]!
    mount.integrity = Math.max(0, mount.integrity - 0.34)
    if (mount.integrity <= 0) mount.disabled = true
  }
}

export function weaponCanBear(
  attacker: BattleShip,
  target: BattleShip,
  profile: WeaponProfile,
  mountArcCenter: number,
  mountArcWidth: number
): boolean {
  const dx = target.x - attacker.x
  const dz = target.z - attacker.z
  const distance = Math.hypot(dx, dz)
  if (distance > profile.range + 0.01) return false
  const width = Math.min(profile.arc, mountArcWidth)
  const bearing = angleDiff(attacker.heading + mountArcCenter, Math.atan2(dx, dz))
  return Math.abs(bearing) <= width / 2
}

export function spawnCombatant(spawn: BattleSpawn): BattleShip {
  const design = spawn.design
  const structure = design.structure * spawn.shipDefense
  const shield = design.shield * spawn.shipDefense
  const ship: BattleShip = {
    id: spawn.id,
    empireId: spawn.empireId,
    name: spawn.name,
    designId: spawn.id,
    x: spawn.x,
    z: spawn.z,
    heading: spawn.heading,
    speed: 0,
    turnRate: design.turn || 1,
    accel: design.accel || 6,
    maxSpeed: design.speed,
    mass: design.mass,
    evasion: design.evasion,
    ecm: design.ecm,
    computer: design.attack + Math.max(0, spawn.shipAttack - 1) * 10,
    shield,
    shieldMax: shield,
    shieldRegen: design.shieldRegen,
    armor: design.armor * spawn.shipDefense,
    armorMax: design.armor * spawn.shipDefense,
    structure,
    structureMax: structure,
    powerRatio: design.powerRatio,
    mounts: design.weapons.map((weapon, index) => ({
      id: `${spawn.id}-m${index}`,
      componentId: weapon.componentId,
      arcCenter: 0,
      arcWidth: weapon.profile.arc,
      cooldown: weapon.profile.cooldown,
      timer: 0,
      integrity: 1,
      disabled: false
    })),
    pd: design.pd ? { ...design.pd, timer: 0 } : null,
    alive: structure > 0,
    order: { kind: "attack", targetId: null },
    targetId: null,
    morale: 1
  }
  rememberProfiles(ship, spawn.design.weapons)
  return ship
}

export function createBattle(seed: number, spawns: BattleSpawn[]): BattleState {
  return {
    seed,
    rng: seed >>> 0,
    time: 0,
    ships: spawns.map(spawnCombatant),
    projectiles: [],
    log: [],
    outcome: null
  }
}

function shipById(state: BattleState, id: string | null): BattleShip | null {
  if (!id) return null
  return state.ships.find((ship) => ship.id === id && ship.alive) ?? null
}

function targetOf(state: BattleState, ship: BattleShip): BattleShip | null {
  if (ship.order.kind === "hold" || ship.order.kind === "retreat" || ship.order.kind === "escort") return null
  const id = "targetId" in ship.order ? ship.order.targetId : null
  const target = shipById(state, id)
  if (!target || target.empireId === ship.empireId) return null
  return target
}

function steer(ship: BattleShip, heading: number, dt: number, speed: number): void {
  const step = Math.max(-ship.turnRate * dt, Math.min(ship.turnRate * dt, angleDiff(ship.heading, heading)))
  ship.heading += step
  if (ship.speed < speed) ship.speed = Math.min(speed, ship.speed + ship.accel * dt)
  else ship.speed = Math.max(speed, ship.speed - ship.accel * dt)
  ship.x += Math.sin(ship.heading) * ship.speed * dt
  ship.z += Math.cos(ship.heading) * ship.speed * dt
}

function moveShip(state: BattleState, ship: BattleShip, dt: number): void {
  if (!ship.alive) return
  if (ship.order.kind === "hold") {
    steer(ship, ship.heading, dt, 0)
    return
  }
  if (ship.order.kind === "retreat") {
    steer(ship, ship.order.heading, dt, ship.maxSpeed)
    return
  }
  if (ship.order.kind === "escort") {
    const ally = shipById(state, ship.order.targetId)
    if (!ally) {
      steer(ship, ship.heading, dt, 0)
      return
    }
    steer(ship, Math.atan2(ally.x - ship.x, ally.z - ship.z), dt, ship.maxSpeed * 0.8)
    return
  }
  const target = targetOf(state, ship)
  if (!target) {
    steer(ship, ship.heading, dt, ship.maxSpeed * 0.4)
    return
  }
  const offset = ship.order.kind === "flank" ? 0.9 : 0
  const heading = Math.atan2(target.x - ship.x, target.z - ship.z) + offset
  const distance = Math.hypot(target.x - ship.x, target.z - ship.z)
  steer(ship, heading, dt, distance > 28 ? ship.maxSpeed : ship.maxSpeed * 0.45)
}

function held(state: BattleState, attackerEmpire: string | undefined, targetEmpire: string | undefined): boolean {
  return !!state.shieldPlayer && (attackerEmpire === "player" || targetEmpire === "player")
}

function fire(state: BattleState, ship: BattleShip): void {
  const target = targetOf(state, ship)
  for (const mount of ship.mounts) {
    if (mount.disabled) continue
    const stored = findProfile(ship, mount.componentId)
    if (!stored || !target || mount.timer > 0) continue
    if (!weaponCanBear(ship, target, stored, mount.arcCenter, mount.arcWidth)) continue
    const profile = held(state, ship.empireId, target.empireId) ? { ...stored, damage: 0 } : stored
    mount.timer = profile.cooldown / Math.max(0.25, mount.integrity)
    if (profile.mode === "beam") {
      const distance = Math.hypot(target.x - ship.x, target.z - ship.z)
      const chance = clamp(
        profile.accuracy + ship.computer * 0.04 + profile.tracking * 0.05 - target.evasion * 0.03 - target.ecm * 0.035,
        0.08,
        0.92
      ) * clamp(1 - (distance / profile.range) * 0.25, 0.65, 1)
      const drawn = roll(state)
      log(state, { time: state.time, kind: "fire", text: `${ship.name} fires ${mount.componentId}.`, actorId: ship.id, targetId: target.id })
      if (drawn < chance) {
        applyHit(target, profile, drawn)
        log(state, { time: state.time, kind: "hit", text: `${ship.name} hits ${target.name}.`, actorId: ship.id, targetId: target.id, amount: profile.damage })
        if (!target.alive) log(state, { time: state.time, kind: "destroy", text: `${target.name} breaks apart.`, actorId: ship.id, targetId: target.id })
      } else {
        log(state, { time: state.time, kind: "miss", text: `${ship.name} misses ${target.name}.`, actorId: ship.id, targetId: target.id })
      }
      continue
    }
    state.projectiles.push({
      id: `${ship.id}:${mount.id}:${state.projectiles.length}:${Math.round(state.time * 100)}`,
      ownerId: ship.id,
      empireId: ship.empireId,
      kind: profile.mode === "torpedo" ? "torpedo" : profile.mode === "missile" ? "missile" : "bolt",
      x: ship.x + Math.sin(ship.heading) * 2,
      z: ship.z + Math.cos(ship.heading) * 2,
      heading: ship.heading,
      speed: profile.speed,
      damage: profile.damage,
      damageType: profile.damageType,
      shieldMod: profile.shieldMod,
      armorMod: profile.armorMod,
      tracking: profile.tracking,
      hp: profile.hp,
      targetId: target.id,
      ttl: profile.range / Math.max(1, profile.speed) + 1.5,
      guidance: profile.guidance
    })
    log(state, { time: state.time, kind: "fire", text: `${ship.name} launches ${mount.componentId}.`, actorId: ship.id, targetId: target.id })
  }
}

const profiles = new WeakMap<BattleShip, Map<string, WeaponProfile>>()

function findProfile(ship: BattleShip, componentId: string): WeaponProfile | null {
  return profiles.get(ship)?.get(componentId) ?? null
}

function rememberProfiles(ship: BattleShip, designWeapons: { componentId: string; profile: WeaponProfile }[]): void {
  const map = new Map<string, WeaponProfile>()
  for (const weapon of designWeapons) map.set(weapon.componentId, weapon.profile)
  profiles.set(ship, map)
}

function pointDefense(state: BattleState, dt: number): void {
  for (const ship of state.ships) {
    if (!ship.alive || !ship.pd) continue
    if (held(state, ship.empireId, undefined)) continue
    ship.pd.timer -= dt
    if (ship.pd.timer > 0) continue
    let best: Projectile | null = null
    let bestDistance = ship.pd.range
    for (const shot of state.projectiles) {
      if (shot.empireId === ship.empireId) continue
      const gap = Math.hypot(shot.x - ship.x, shot.z - ship.z)
      if (gap <= bestDistance) {
        best = shot
        bestDistance = gap
      }
    }
    if (!best) continue
    ship.pd.timer = ship.pd.cooldown
    best.hp -= ship.pd.damage
    log(state, { time: state.time, kind: "pd", text: `${ship.name} intercepts a ${best.kind}.`, actorId: ship.id, amount: ship.pd.damage })
  }
  state.projectiles = state.projectiles.filter((shot) => shot.hp > 0)
}

function moveShots(state: BattleState, dt: number): void {
  for (const shot of state.projectiles) {
    shot.ttl -= dt
    const target = shipById(state, shot.targetId)
    if (shot.guidance === "homing" && target) {
      const desired = Math.atan2(target.x - shot.x, target.z - shot.z)
      shot.heading += Math.max(-1.6 * dt, Math.min(1.6 * dt, angleDiff(shot.heading, desired)))
    }
    shot.x += Math.sin(shot.heading) * shot.speed * dt
    shot.z += Math.cos(shot.heading) * shot.speed * dt
    if (!target) continue
    if (Math.hypot(target.x - shot.x, target.z - shot.z) > 1.8) continue
    const damage = held(state, shot.empireId, target.empireId) ? 0 : shot.damage
    applyHit(target, { ...shot, damage }, roll(state))
    shot.hp = 0
    log(state, {
      time: state.time,
      kind: target.alive ? "hit" : "destroy",
      text: target.alive ? `${shot.kind} strikes ${target.name}.` : `${target.name} breaks apart.`,
      actorId: shot.ownerId,
      targetId: target.id,
      amount: shot.damage
    })
  }
  state.projectiles = state.projectiles.filter((shot) => shot.hp > 0 && shot.ttl > 0)
}

function finish(state: BattleState): void {
  if (state.outcome) return
  const living = new Set(state.ships.filter((ship) => ship.alive).map((ship) => ship.empireId))
  if (living.size > 1 || state.ships.length === 0) return
  const winner = living.values().next().value ?? null
  state.outcome = { winnerEmpireId: winner, reason: winner ? "The other side is gone." : "Both sides are gone." }
  log(state, { time: state.time, kind: "victory", text: state.outcome.reason, actorId: winner ?? undefined })
}

export function stepBattle(state: BattleState, commands: BattleCommand[], dt: number): BattleState {
  if (state.outcome) return state
  const step = Math.max(0, Math.min(dt, 0.05))
  state.time += step
  for (const command of commands) {
    const ship = state.ships.find((entry) => entry.id === command.shipId && entry.alive)
    if (ship) ship.order = command.order
  }
  for (const command of chooseOrders(state)) {
    const ship = state.ships.find((entry) => entry.id === command.shipId && entry.alive)
    if (!ship) continue
    const fraction = ship.structure / Math.max(1, ship.structureMax)
    const wasRetreat = ship.order.kind === "retreat"
    if (fraction < 0.25 || ship.order.kind === "attack" || ship.order.kind === "focus" || ship.order.kind === "flank") {
      ship.order = command.order
      if (!wasRetreat && ship.order.kind === "retreat") {
        log(state, { time: state.time, kind: "retreat", text: `${ship.name} turns out.`, actorId: ship.id })
      }
    }
  }
  for (const ship of state.ships) {
    if (!ship.alive) continue
    ship.shield = Math.min(ship.shieldMax, ship.shield + ship.shieldRegen * step)
    for (const mount of ship.mounts) {
      if (!mount.disabled) mount.timer = Math.max(0, mount.timer - step * ship.powerRatio)
    }
    moveShip(state, ship, step)
    if (ship.order.kind !== "retreat" && ship.order.kind !== "hold") fire(state, ship)
  }
  pointDefense(state, step)
  moveShots(state, step)
  finish(state)
  return state
}

export function simulateBattle(state: BattleState, seconds: number): BattleState {
  const steps = Math.max(0, Math.round(seconds / 0.05))
  for (let i = 0; i < steps; i++) stepBattle(state, [], 0.05)
  return state
}
