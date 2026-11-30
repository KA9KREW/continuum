import type { AttributeKey, Personality, RaceProfile, RaceSpecialId } from "../domain"
import type { BodyKind } from "../types"

export const RACE_BUDGET = 14

export const ATTRIBUTE_KEYS: readonly AttributeKey[] = [
  "growth",
  "farming",
  "industry",
  "research",
  "money",
  "shipAttack",
  "shipDefense",
  "ground",
  "spy"
]

export const ATTRIBUTE_COST: Record<number, number> = {
  [-2]: -3,
  [-1]: -1,
  0: 0,
  1: 2,
  2: 5,
  3: 8
}

export interface SpecialDef {
  id: RaceSpecialId
  name: string
  cost: number
  blurb: string
}

export const SPECIALS: readonly SpecialDef[] = [
  { id: "lithovore", name: "Lithovore", cost: 6, blurb: "Eats minerals instead of food and ignores farms." },
  { id: "creative", name: "Creative", cost: 8, blurb: "Finishing a tech grants every other application in that tier." },
  { id: "uncreative", name: "Uncreative", cost: -5, blurb: "Only the main application in each tier can be researched." },
  { id: "repulsive", name: "Repulsive", cost: -4, blurb: "Other empires start and stay colder." },
  { id: "charismatic", name: "Charismatic", cost: 4, blurb: "Treaties come easier and standings drift upward." },
  { id: "telepathic", name: "Telepathic", cost: 6, blurb: "Reads intentions. Spying and first contact are stronger." },
  { id: "lucky", name: "Lucky", cost: 4, blurb: "A small edge on research breakthroughs and battle rolls." },
  { id: "omniscient", name: "Omniscient", cost: 6, blurb: "Sees empire fleets and colony sheets without a scan." },
  { id: "stealthy", name: "Stealthy", cost: 5, blurb: "Ships and spies are harder to notice." },
  { id: "warlord", name: "Warlord", cost: 4, blurb: "Prefers war and holds together at low hull." },
  { id: "low-g", name: "Low-G", cost: -2, blurb: "Home populations stay smaller." },
  { id: "rich-home", name: "Rich Homeworld", cost: 2, blurb: "The capital starts with richer minerals." },
  { id: "poor-home", name: "Poor Homeworld", cost: -2, blurb: "The capital starts mineral-poor." },
  { id: "artifacts", name: "Artifacts", cost: 3, blurb: "Ancient ruins add to research output." },
  { id: "cybernetic", name: "Cybernetic", cost: 5, blurb: "Eats less food and works factories harder." },
  { id: "tolerant", name: "Tolerant", cost: 6, blurb: "Hostile climates still support a population." },
  { id: "aquatic", name: "Aquatic", cost: 3, blurb: "Ocean and swamp worlds hold more people." },
  { id: "unity", name: "Unity", cost: 3, blurb: "Morale does not fall. Government is not a lever." }
]

export interface RaceDraft {
  id: string
  name: string
  blurb: string
  color: string
  personality: Personality
  homeBias: BodyKind
  attributes: Partial<Record<AttributeKey, number>>
  specials: RaceSpecialId[]
}

export type CompiledRace = { ok: true; race: RaceProfile } | { ok: false; error: string }

function multiplier(level: number): number {
  if (level >= 0) return 1 + level * 0.2
  return 1 + level * 0.15
}

export function raceCost(draft: Pick<RaceDraft, "attributes" | "specials">): number {
  let cost = 0
  for (const key of ATTRIBUTE_KEYS) {
    const level = draft.attributes[key] ?? 0
    cost += ATTRIBUTE_COST[level] ?? 99
  }
  for (const id of draft.specials) cost += SPECIALS.find((entry) => entry.id === id)?.cost ?? 99
  return cost
}

export function compileRace(draft: RaceDraft): CompiledRace {
  for (const key of ATTRIBUTE_KEYS) {
    const level = draft.attributes[key] ?? 0
    if (ATTRIBUTE_COST[level] == null) return { ok: false, error: `${key} level ${level} is not on the scale.` }
  }
  for (const id of draft.specials) {
    if (!SPECIALS.some((entry) => entry.id === id)) return { ok: false, error: `Unknown special ${id}.` }
  }
  if (draft.specials.includes("creative") && draft.specials.includes("uncreative")) {
    return { ok: false, error: "A race cannot be both creative and uncreative." }
  }
  if (draft.specials.includes("repulsive") && draft.specials.includes("charismatic")) {
    return { ok: false, error: "A race cannot be both repulsive and charismatic." }
  }
  const cost = raceCost(draft)
  if (cost > RACE_BUDGET) return { ok: false, error: `${draft.name} spends ${cost}, over the budget of ${RACE_BUDGET}.` }

  const attributes = {} as Record<AttributeKey, number>
  for (const key of ATTRIBUTE_KEYS) attributes[key] = draft.attributes[key] ?? 0
  const has = (id: RaceSpecialId) => draft.specials.includes(id)

  const race: RaceProfile = {
    id: draft.id,
    name: draft.name,
    blurb: draft.blurb,
    color: draft.color,
    personality: draft.personality,
    homeBias: draft.homeBias,
    attributes,
    specials: [...draft.specials],
    cost,
    growth: multiplier(attributes.growth),
    farming: has("lithovore") ? 0 : multiplier(attributes.farming),
    industry: multiplier(attributes.industry) * (has("cybernetic") ? 1.15 : 1),
    research: multiplier(attributes.research),
    money: multiplier(attributes.money),
    shipAttack: multiplier(attributes.shipAttack),
    shipDefense: multiplier(attributes.shipDefense),
    ground: multiplier(attributes.ground),
    spy: multiplier(attributes.spy) * (has("telepathic") ? 1.25 : 1) * (has("stealthy") ? 1.2 : 1),
    diplomacy: (has("charismatic") ? 1.35 : 1) * (has("repulsive") ? 0.55 : 1) * (has("telepathic") ? 1.1 : 1),
    creative: has("creative"),
    uncreative: has("uncreative"),
    lithovore: has("lithovore"),
    aquatic: has("aquatic"),
    cybernetic: has("cybernetic"),
    tolerant: has("tolerant"),
    repulsive: has("repulsive"),
    charismatic: has("charismatic"),
    telepathic: has("telepathic"),
    lucky: has("lucky"),
    omniscient: has("omniscient"),
    stealthy: has("stealthy"),
    warlord: has("warlord"),
    lowG: has("low-g"),
    artifacts: has("artifacts"),
    richHome: has("rich-home"),
    poorHome: has("poor-home"),
    unity: has("unity")
  }
  return { ok: true, race }
}

function preset(draft: RaceDraft): RaceProfile {
  const compiled = compileRace(draft)
  if (!compiled.ok) throw new Error(compiled.error)
  return compiled.race
}

export const PRESET_RACES: readonly RaceProfile[] = [
  preset({
    id: "human",
    name: "Human",
    blurb: "A balanced people with the full point budget still open.",
    color: "#d7d1c5",
    personality: "honor",
    homeBias: "terran",
    attributes: {},
    specials: []
  }),
  preset({
    id: "psilon",
    name: "Psilon",
    blurb: "Researchers who finish a tier and keep every application in it.",
    color: "#8fd0c6",
    personality: "science",
    homeBias: "terran",
    attributes: { research: 2 },
    specials: ["creative"]
  }),
  preset({
    id: "silicoid",
    name: "Silicoid",
    blurb: "Mineral eaters. Farms mean nothing. Hostile rock is home.",
    color: "#c4b08a",
    personality: "erratic",
    homeBias: "barren",
    attributes: { farming: -2, industry: 1 },
    specials: ["lithovore"]
  }),
  preset({
    id: "meklar",
    name: "Meklar",
    blurb: "Factory bodies. They eat less and out-produce a normal yard.",
    color: "#9aa4ad",
    personality: "trade",
    homeBias: "arid",
    attributes: { industry: 2 },
    specials: ["cybernetic"]
  }),
  preset({
    id: "sakkra",
    name: "Sakkra",
    blurb: "Fast breeders. A colony fills almost as soon as it is founded.",
    color: "#86a35b",
    personality: "honor",
    homeBias: "jungle",
    attributes: { growth: 3, farming: 1 },
    specials: []
  }),
  preset({
    id: "alkari",
    name: "Alkari",
    blurb: "Born in the cockpit. Defense and a clean firing solution.",
    color: "#7eb0d4",
    personality: "honor",
    homeBias: "ocean",
    attributes: { shipDefense: 2, shipAttack: 1 },
    specials: []
  }),
  preset({
    id: "mrrshan",
    name: "Mrrshan",
    blurb: "Hunters. Their guns hit harder than the hull deserves.",
    color: "#d08a4a",
    personality: "warlord",
    homeBias: "desert",
    attributes: { shipAttack: 3 },
    specials: []
  }),
  preset({
    id: "bulrathi",
    name: "Bulrathi",
    blurb: "Ground fighters. A pad assault is their native language.",
    color: "#8d5a3c",
    personality: "warlord",
    homeBias: "tundra",
    attributes: { ground: 3, growth: 1 },
    specials: []
  }),
  preset({
    id: "darlok",
    name: "Darlok",
    blurb: "Spies and quiet ships. Other empires hear about them late.",
    color: "#6d5b8a",
    personality: "erratic",
    homeBias: "toxic",
    attributes: { spy: 2 },
    specials: ["stealthy"]
  }),
  preset({
    id: "klackon",
    name: "Klackon",
    blurb: "One mind, one application per tier, a great deal of industry.",
    color: "#c9a227",
    personality: "honor",
    homeBias: "arid",
    attributes: { industry: 3, growth: 1 },
    specials: ["uncreative"]
  }),
  preset({
    id: "elerian",
    name: "Elerian",
    blurb: "Telepaths. They know what you intend before the fleet arrives.",
    color: "#c58ad0",
    personality: "science",
    homeBias: "ocean",
    attributes: { research: 1, spy: 1 },
    specials: ["telepathic"]
  }),
  preset({
    id: "gnolam",
    name: "Gnolam",
    blurb: "Merchants with a gift for being liked. Money and treaties.",
    color: "#e0c36a",
    personality: "trade",
    homeBias: "terran",
    attributes: { money: 2 },
    specials: ["charismatic"]
  })
]

export function raceById(id: string): RaceProfile | null {
  return PRESET_RACES.find((race) => race.id === id) ?? null
}
