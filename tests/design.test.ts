import { describe, expect, it } from "vitest"
import { POINT_FRIGATE } from "../src/sim/content/examples"
import { deriveDesign } from "../src/sim/ships/design"

describe("ship design", () => {
  it("rejects locked modules and overflow, stacks shields, and scales regen by power", () => {
    const starter = deriveDesign(POINT_FRIGATE, [])
    expect(starter.valid).toBe(true)
    expect(starter.structure).toBe(48)
    expect(starter.armor).toBe(14)

    const locked = deriveDesign(
      { id: "locked", name: "Locked", hullId: "frigate", parts: [{ slot: "gun", componentId: "laser-cannon" }] },
      []
    )
    expect(locked.valid).toBe(false)

    const crowded = deriveDesign(
      {
        id: "crowded",
        name: "Crowded",
        hullId: "frigate",
        parts: Array.from({ length: 7 }, (_, index) => ({ slot: `g${index}`, componentId: "point-laser" }))
      },
      []
    )
    expect(crowded.valid).toBe(false)

    const twin = deriveDesign(
      {
        id: "twin",
        name: "Twin",
        hullId: "frigate",
        parts: [
          { slot: "engine", componentId: "chemical-drive" },
          { slot: "a", componentId: "class-i-shield" },
          { slot: "b", componentId: "class-i-shield" }
        ]
      },
      ["force-fields-class-i"]
    )
    expect(twin.valid).toBe(true)
    expect(twin.shield).toBe(44)
    expect(twin.shieldRegen).toBe(4)

    const starved = deriveDesign(
      { id: "starved", name: "Starved", hullId: "frigate", parts: [{ slot: "a", componentId: "class-i-shield" }] },
      ["force-fields-class-i"]
    )
    expect(starved.powerRatio).toBe(0.45)
    expect(starved.shieldRegen).toBeCloseTo(0.9)

    const engines = deriveDesign(
      {
        id: "engines",
        name: "Engines",
        hullId: "frigate",
        parts: [
          { slot: "a", componentId: "chemical-drive" },
          { slot: "b", componentId: "chemical-drive" }
        ]
      },
      []
    )
    expect(engines.speed).toBeCloseTo(11.5)
  })
})
