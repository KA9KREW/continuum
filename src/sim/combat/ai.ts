import type { BattleCommand, BattleShip, BattleState } from "../domain"

function nearestEnemy(state: BattleState, ship: BattleShip): BattleShip | null {
  let best: BattleShip | null = null
  let bestDistance = Infinity
  for (const other of state.ships) {
    if (!other.alive || other.empireId === ship.empireId) continue
    const gap = Math.hypot(other.x - ship.x, other.z - ship.z)
    if (gap < bestDistance) {
      best = other
      bestDistance = gap
    }
  }
  return best
}

function weakestEnemy(state: BattleState, ship: BattleShip): BattleShip | null {
  let best: BattleShip | null = null
  let bestFraction = Infinity
  for (const other of state.ships) {
    if (!other.alive || other.empireId === ship.empireId) continue
    const fraction = other.structure / Math.max(1, other.structureMax)
    if (fraction < bestFraction) {
      best = other
      bestFraction = fraction
    }
  }
  return best
}

export function chooseOrders(state: BattleState): BattleCommand[] {
  const commands: BattleCommand[] = []
  for (const ship of state.ships) {
    if (!ship.alive) continue
    const fraction = ship.structure / Math.max(1, ship.structureMax)
    if (fraction < 0.25) {
      const enemy = nearestEnemy(state, ship)
      const heading = enemy ? Math.atan2(ship.x - enemy.x, ship.z - enemy.z) : ship.heading
      commands.push({ shipId: ship.id, order: { kind: "retreat", heading } })
      continue
    }
    if (ship.order.kind === "hold" || ship.order.kind === "retreat" || ship.order.kind === "escort") continue
    const target = ship.order.kind === "focus" ? weakestEnemy(state, ship) : nearestEnemy(state, ship)
    if (!target) continue
    if (ship.order.kind === "focus") commands.push({ shipId: ship.id, order: { kind: "focus", targetId: target.id } })
    else if (ship.order.kind === "flank") commands.push({ shipId: ship.id, order: { kind: "flank", targetId: target.id } })
    else commands.push({ shipId: ship.id, order: { kind: "attack", targetId: target.id } })
  }
  return commands
}
