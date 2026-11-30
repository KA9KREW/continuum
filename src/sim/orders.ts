import { isColonySite } from "./catalog"
import { bodyPosition, findBody, homeBody } from "./space"
import type { ShipState, UniverseState } from "./types"

export function integrate(ship: ShipState, dt: number): void {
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

/** The hold movement the flight tick already uses. Heading stays put. */
export function stepHold(ship: ShipState, dt: number): void {
  ship.speed = Math.max(0, ship.speed - 18 * dt)
  ship.x += Math.sin(ship.heading) * ship.speed * dt
  ship.z += Math.cos(ship.heading) * ship.speed * dt
}

/** The patrol movement the flight tick already uses. Cruise defaults to the seated speed. */
export function stepPatrol(ship: ShipState, dt: number, cruise = 10): void {
  ship.heading += 0.35 * dt
  ship.speed += (cruise - ship.speed) * Math.min(1, dt * 2)
  ship.x += Math.sin(ship.heading) * ship.speed * dt
  ship.z += Math.cos(ship.heading) * ship.speed * dt
}

/** Hold, patrol, and mine movement the flight tick already uses. */
export function stepOrder(state: UniverseState, ship: ShipState, dt: number): void {
  if (ship.standing === "hold") {
    stepHold(ship, dt)
    return
  }
  if (ship.standing === "patrol") {
    stepPatrol(ship, dt)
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
  if (state.tutorialDone) {
    const selected = findBody(state, state.selectedId)
    if (selected?.surveyed && (isColonySite(selected.kind) || selected.kind === "asteroid-belt")) target = selected
  }
  const position = bodyPosition(target, state.universeSeconds)
  steerToward(ship, position.x, position.z, dt, target.radius + 14)
  integrate(ship, dt)
}
