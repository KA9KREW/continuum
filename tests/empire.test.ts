import { describe, expect, it } from "vitest"
import type { EmpireSystem } from "../src/sim/empire/generate"
import { generateEmpires } from "../src/sim/empire/generate"
import { stepEmpires } from "../src/sim/empire/strategic"
import { desireWar } from "../src/sim/diplomacy/relations"

const systems: EmpireSystem[] = [
  { id: "home-system", name: "Home", bodies: [{ id: "home", kind: "terran", minerals: 60, habitability: 80, radius: 3 }] },
  { id: "spinward", name: "Spin", bodies: [{ id: "spinward-prime", kind: "desert", minerals: 40, habitability: 40, radius: 3 }] }
]

describe("empires and standings", () => {
  it("places one home each, repeats a seed, and grows colony industry", () => {
    const first = generateEmpires("keel", systems, "human")
    const second = generateEmpires("keel", systems, "human")
    expect(first.map((empire) => empire.colonies[0]?.systemId)).toEqual(second.map((empire) => empire.colonies[0]?.systemId))
    const homes = first.map((empire) => empire.colonies[0]!.systemId)
    expect(new Set(homes).size).toBe(homes.length)

    const colony = first[0]!.colonies[0]!
    const stepped = stepEmpires(first, [], [{ systemId: colony.systemId, bodyId: colony.bodyId, kind: "terran", minerals: 60, habitability: 80, radius: 3 }], 60)
    expect(stepped.empires[0]!.colonies[0]!.stockpile.industry).toBeGreaterThan(colony.stockpile.industry)
    expect(first[0]!.colonies[0]!.stockpile.industry).toBe(0)
  })

  it("decides war from personality without a roll", () => {
    expect(desireWar("warlord", -40, 1)).toBe(true)
    expect(desireWar("honor", 0, 2)).toBe(false)
    expect(desireWar("trade", -80, 1.3)).toBe(true)
    expect(desireWar("science", -10, 1)).toBe(false)
  })
})
