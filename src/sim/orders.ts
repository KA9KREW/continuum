import type { ShipState } from "./types"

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
