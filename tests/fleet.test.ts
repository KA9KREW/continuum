import { describe, expect, it } from "vitest"
import type { Empire, Personality } from "../src/sim/domain"
import { stepEmpires } from "../src/sim/empire/strategic"
import { blankResearch } from "../src/sim/research/engine"

function empire(id: string, personality: Personality, systemId: string, player = false): Empire {
  return {
    id,
    name: id,
    raceId: "human",
    isPlayer: player,
    personality,
    research: blankResearch(),
    treasury: 0,
    colonies: [
      {
        id: `${id}-colony`,
        bodyId: `${id}-body`,
        systemId,
        ownerId: id,
        population: 1,
        maxPopulation: 2,
        allocation: { food: 1 / 3, industry: 1 / 3, research: 1 / 3 },
        stockpile: { food: 0, industry: 0, research: 0 },
        pollution: 0,
        morale: 1,
        buildings: [],
        queue: [],
        treasury: 0
      }
    ],
    designs: [],
    fleets: player
      ? []
      : [
          {
            id: `${id}-fleet`,
            empireId: id,
            systemId,
            ships: [{ designId: "frigate", count: 1 }],
            order: "defend",
            targetSystemId: null,
            elapsed: 0
          }
        ]
  }
}

describe("cpu fleets", () => {
  it("moves a warlord fleet onto a neighbor and leaves an honor fleet at home", () => {
    const stepped = stepEmpires(
      [empire("player", "honor", "home-system", true), empire("mrrshan", "warlord", "spinward"), empire("sakkra", "honor", "coreward")],
      [],
      [],
      90
    )
    const warlord = stepped.empires.find((entry) => entry.id === "mrrshan")!
    const honor = stepped.empires.find((entry) => entry.id === "sakkra")!
    expect(warlord.fleets[0]!.systemId).toBe("home-system")
    expect(warlord.fleets[0]!.order).toBe("defend")
    expect(warlord.colonies[0]!.systemId).toBe("spinward")
    expect(honor.fleets[0]!.systemId).toBe("coreward")
    expect(honor.fleets[0]!.order).toBe("defend")
  })
})
