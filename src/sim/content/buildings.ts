import type { BuildingDef } from "../domain"

function building(partial: Pick<BuildingDef, "id" | "name" | "cost" | "techId"> & Partial<BuildingDef>): BuildingDef {
  return {
    upkeep: 0,
    limit: 1,
    food: 0,
    industry: 0,
    research: 0,
    pollution: 0,
    morale: 0,
    defense: 0,
    housing: 0,
    growth: 0,
    mineral: 0,
    ...partial
  }
}

export const BUILDINGS: readonly BuildingDef[] = [
  building({ id: "housing", name: "Housing", cost: 20, techId: null, limit: 4, housing: 1, morale: 0.02 }),
  building({ id: "starport", name: "Starport", cost: 40, techId: null, industry: 0.05 }),
  building({ id: "marine-barracks", name: "Marine Barracks", cost: 30, techId: "sociology-space-academy", defense: 3, limit: 2 }),
  building({ id: "automated-factory", name: "Automated Factory", cost: 60, techId: "construction-automated-factory", industry: 0.28, pollution: 0.15, limit: 3 }),
  building({ id: "hydroponic-farm", name: "Hydroponic Farm", cost: 40, techId: "biology-hydroponic", food: 0.35, limit: 3 }),
  building({ id: "biospheres", name: "Biospheres", cost: 70, techId: "biology-biospheres", housing: 2, food: 0.1 }),
  building({ id: "research-lab", name: "Research Lab", cost: 55, techId: "computers-research-lab", research: 0.3, limit: 3 }),
  building({ id: "pollution-processor", name: "Pollution Processor", cost: 45, techId: "chemistry-pollution-processor", pollution: -0.45 }),
  building({ id: "missile-base", name: "Missile Base", cost: 50, techId: "construction-missile-base", defense: 6, limit: 2 }),
  building({ id: "robo-miner", name: "Robo-Miners", cost: 65, techId: "construction-robo-miners", mineral: 0.25, industry: 0.08 }),
  building({ id: "cloning-center", name: "Cloning Center", cost: 80, techId: "biology-cloning", growth: 0.25 }),
  building({ id: "radiation-shield", name: "Radiation Shield", cost: 90, techId: "force-fields-radiation-shield", defense: 4 }),
  building({ id: "space-academy", name: "Space Academy", cost: 40, techId: "sociology-space-academy", morale: 0.05, defense: 1 }),
  building({ id: "alien-management", name: "Alien Management", cost: 50, techId: "sociology-alien-management", morale: 0.08 }),
  building({ id: "soil-enrichment", name: "Soil Enrichment", cost: 60, techId: "biology-soil-enrichment", food: 0.2 }),
  building({ id: "star-fortress", name: "Star Fortress", cost: 220, techId: "construction-star-fortress", defense: 14, industry: 0.05 })
]

export function buildingById(id: string): BuildingDef | null {
  return BUILDINGS.find((entry) => entry.id === id) ?? null
}
