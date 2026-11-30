import { describe, expect, it } from "vitest"
import { POINT_FRIGATE } from "../src/sim/content/examples"
import { techById } from "../src/sim/content/techs"
import { runProduction } from "../src/sim/away"
import { createUniverse } from "../src/sim/generate"
import { deskHtml } from "../src/ui/desk"

describe("personality research", () => {
  it("sends a science empire into computers and a trade empire into sociology", () => {
    const state = createUniverse("cpu-bent", "Ada", false)
    const cpus = state.empires.filter((empire) => !empire.isPlayer)
    const science = cpus.find((empire) => empire.personality === "science") ?? cpus[0]!
    const trade = cpus.find((empire) => empire.personality === "trade" && empire.id !== science.id) ?? cpus.find((empire) => empire.id !== science.id)!
    science.personality = "science"
    science.research.known = ["physics-laser-cannon"]
    trade.personality = "trade"
    runProduction(state, 96000)
    const learnedScience = state.empires.find((empire) => empire.id === science.id)!
    const learnedTrade = state.empires.find((empire) => empire.id === trade.id)!
    const computer = learnedScience.research.known.map((id) => techById(id)).find((tech) => tech?.field === "computers")
    const social = learnedTrade.research.known.map((id) => techById(id)).find((tech) => tech?.field === "sociology")
    expect(learnedScience.research.known).toContain("physics-laser-cannon")
    expect(computer?.field).toBe("computers")
    expect(social?.field).toBe("sociology")
    const page = deskHtml(state, "standings", POINT_FRIGATE)
    const scienceRow = page.split("<article").find((part) => part.includes(science.name))
    const tradeRow = page.split("<article").find((part) => part.includes(trade.name))
    expect(scienceRow).toContain(computer!.name)
    expect(tradeRow).toContain(social!.name)
  })
})
