import { describe, expect, it } from "vitest"
import { POINT_FRIGATE } from "../src/sim/content/examples"
import { createUniverse } from "../src/sim/generate"
import { deskHtml } from "../src/ui/desk"

describe("standings training", () => {
  it("names a partial project on that empire's standings line", () => {
    const state = createUniverse("cpu-training", "Ada", false)
    const empire = state.empires.find((entry) => !entry.isPlayer)!
    empire.research.known = ["physics-laser-cannon"]
    empire.research.selected = { computers: "computers-electronic" }
    empire.research.progress = { "computers-electronic": 20 }
    const page = deskHtml(state, "standings", POINT_FRIGATE)
    const row = page.split("<article").find((part) => part.includes(empire.name))
    expect(row).toContain("knows Laser Cannon")
    expect(row).toContain("computers · Electronic Computer 40%")
  })
})
