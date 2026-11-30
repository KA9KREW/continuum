import { describe, expect, it } from "vitest"
import { TECH_FIELDS } from "../src/sim/domain"
import { BUILDINGS, COMPONENTS, HULLS, PRESET_RACES, RACE_BUDGET, TECHS, compileRace } from "../src/sim/content"

describe("content catalogs", () => {
  it("resolves every tech requirement and every module unlock", () => {
    const techIds = new Set(TECHS.map((tech) => tech.id))
    expect(techIds.size).toBe(TECHS.length)
    for (const tech of TECHS) {
      for (const requirement of tech.requires) expect(techIds.has(requirement)).toBe(true)
    }
    const visiting = new Set<string>()
    const visited = new Set<string>()
    const walk = (id: string): void => {
      if (visited.has(id)) return
      if (visiting.has(id)) throw new Error(`cycle at ${id}`)
      visiting.add(id)
      for (const requirement of TECHS.find((tech) => tech.id === id)!.requires) walk(requirement)
      visiting.delete(id)
      visited.add(id)
    }
    for (const tech of TECHS) walk(tech.id)

    for (const field of TECH_FIELDS) {
      expect(TECHS.some((tech) => tech.field === field && tech.tier === 1 && tech.requires.length === 0)).toBe(true)
    }
    for (const part of [...COMPONENTS, ...HULLS, ...BUILDINGS]) {
      expect(part.techId == null || techIds.has(part.techId)).toBe(true)
    }
  })

  it("keeps every preset race inside the point budget", () => {
    expect(PRESET_RACES.length).toBeGreaterThanOrEqual(8)
    for (const race of PRESET_RACES) {
      expect(race.cost).toBeLessThanOrEqual(RACE_BUDGET)
      const again = compileRace({
        id: race.id,
        name: race.name,
        blurb: race.blurb,
        color: race.color,
        personality: race.personality,
        homeBias: race.homeBias,
        attributes: race.attributes,
        specials: race.specials
      })
      expect(again.ok).toBe(true)
    }
    const over = compileRace({
      id: "over",
      name: "Over",
      blurb: "",
      color: "#fff",
      personality: "erratic",
      homeBias: "terran",
      attributes: { research: 3, industry: 3 },
      specials: ["creative"]
    })
    expect(over.ok).toBe(false)
  })
})
