import { describe, expect, it } from "vitest"
import { POINT_FRIGATE } from "../src/sim/content/examples"
import { raceById } from "../src/sim/content/races"
import { runProduction } from "../src/sim/away"
import { createUniverse } from "../src/sim/generate"
import { availableTechs } from "../src/sim/research/engine"
import { deskHtml } from "../src/ui/desk"

describe("cpu field research", () => {
  it("advances the next physics tech after Laser Cannon and standings names it", () => {
    const state = createUniverse("cpu-field", "Ada", false)
    const other = state.empires.find((empire) => !empire.isPlayer && empire.personality !== "warlord")!
    other.research.known = ["physics-laser-cannon"]
    const project = availableTechs(other.research, raceById(other.raceId)!)[0]!
    expect(project.field).toBe("physics")
    runProduction(state, 400000)
    const learned = state.empires.find((empire) => empire.id === other.id)!
    expect(learned.research.known).toContain(project.id)
    const page = deskHtml(state, "standings", POINT_FRIGATE)
    const row = page.split("<article").find((part) => part.includes(other.name))
    expect(row).toContain("knows ")
    expect(row).toContain(project.name)
  })
})
