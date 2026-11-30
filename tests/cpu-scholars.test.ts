import { describe, expect, it } from "vitest"
import { POINT_FRIGATE } from "../src/sim/content/examples"
import { raceById } from "../src/sim/content/races"
import { techById } from "../src/sim/content/techs"
import { runProduction } from "../src/sim/away"
import { createUniverse } from "../src/sim/generate"
import { availableTechs, blankResearch } from "../src/sim/research/engine"
import { deskHtml } from "../src/ui/desk"

describe("cpu scholars", () => {
  it("names a non-warlord's finished project on that empire's standings row", () => {
    const state = createUniverse("cpu-scholars", "Ada", false)
    const other = state.empires.find((empire) => !empire.isPlayer && empire.personality !== "warlord")!
    const field = other.personality === "science" ? "computers"
      : other.personality === "trade" ? "sociology"
      : other.personality === "honor" ? "force-fields"
      : other.personality === "erratic" ? "power"
      : "physics"
    const project = availableTechs(blankResearch(), raceById(other.raceId)!).find((tech) => tech.field === field)!
    runProduction(state, 96000)
    const learned = state.empires.find((empire) => empire.id === other.id)!
    expect(learned.research.known).toContain(project.id)
    const page = deskHtml(state, "standings", POINT_FRIGATE)
    const row = page.split("<article").find((part) => part.includes(other.name))
    expect(row).toContain(`knows ${techById(project.id)!.name}`)
  })
})
