import type { BodyKind, StarClass } from "./types"

export const STAR_CLASSES: readonly StarClass[] = [
  "O",
  "B",
  "A",
  "F",
  "G",
  "K",
  "M",
  "brown-dwarf",
  "white-dwarf",
  "neutron",
  "black-hole"
]

export const BODY_KINDS: readonly BodyKind[] = [
  "terran",
  "jungle",
  "ocean",
  "swamp",
  "desert",
  "arid",
  "tundra",
  "barren",
  "radiated",
  "toxic",
  "inferno",
  "asteroid-belt",
  "gas-giant",
  "ice-giant"
]

export const STAR_LABEL: Record<StarClass, string> = {
  O: "Class O",
  B: "Class B",
  A: "Class A",
  F: "Class F",
  G: "Class G",
  K: "Class K",
  M: "Class M",
  "brown-dwarf": "Brown dwarf",
  "white-dwarf": "White dwarf",
  neutron: "Neutron star",
  "black-hole": "Black hole"
}

export const STAR_BLURB: Record<StarClass, string> = {
  O: "A rare blue furnace. Worlds this close are scorched.",
  B: "Blue-white and fierce. Habitable orbits sit far out.",
  A: "White and young. The warm band is wide and bright.",
  F: "Yellow-white. A comfortable star for a first colony.",
  G: "Yellow, like the Sun. The usual home of a garden world.",
  K: "Orange and steady. Long-lived, with a close habitable band.",
  M: "A red dwarf. The warm worlds huddle in close.",
  "brown-dwarf": "A failed star. Dim, cold, and poor in light.",
  "white-dwarf": "A dead sun, collapsed to a hot remnant.",
  neutron: "A city-sized cinder. The system is a graveyard.",
  "black-hole": "A dead star that keeps the light. Nothing here is a home."
}

export const BODY_LABEL: Record<BodyKind, string> = {
  terran: "Terran",
  jungle: "Jungle",
  ocean: "Ocean",
  swamp: "Swamp",
  desert: "Desert",
  arid: "Arid",
  tundra: "Tundra",
  barren: "Barren",
  radiated: "Radiated",
  toxic: "Toxic",
  inferno: "Inferno",
  "asteroid-belt": "Asteroid belt",
  "gas-giant": "Gas giant",
  "ice-giant": "Ice giant"
}

export const BODY_BLURB: Record<BodyKind, string> = {
  terran: "A garden world. The best ground a colony can ask for.",
  jungle: "Hot, wet, and fertile. Thick air over a rich crust.",
  ocean: "A deep water world with scattered land.",
  swamp: "Shallow seas and heavy air. Livable, and damp.",
  desert: "Dry rock and dust. A colony drinks carefully here.",
  arid: "Thin water, hard light. Habitable with effort.",
  tundra: "Frozen ground at the edge of the warm band.",
  barren: "Airless or nearly so. A mine, not a home, unless you bring everything.",
  radiated: "A hostile sheet. The crust is cooked and sterile.",
  toxic: "A poisoned atmosphere. No colony site.",
  inferno: "Molten and choking. No colony site.",
  "asteroid-belt": "A field of rock, not a world. You mine it. You do not settle it.",
  "gas-giant": "A huge atmosphere with no surface to stand on.",
  "ice-giant": "A cold giant. Wind, ice, and no ground."
}

const COLONY_SITES = new Set<BodyKind>([
  "terran",
  "jungle",
  "ocean",
  "swamp",
  "desert",
  "arid",
  "tundra",
  "barren"
])

export function isColonySite(kind: BodyKind): boolean {
  return COLONY_SITES.has(kind)
}

export function habitabilityBand(value: number): string {
  if (value >= 80) return "Ideal"
  if (value >= 60) return "Welcoming"
  if (value >= 40) return "Marginal"
  if (value >= 20) return "Harsh"
  return "Hostile"
}

export function mineralBand(value: number): string {
  if (value >= 70) return "Rich"
  if (value >= 40) return "Adequate"
  return "Poor"
}

export function siteLine(kind: BodyKind): string {
  if (kind === "asteroid-belt") return "A field. Mine it from a ship."
  if (kind === "gas-giant" || kind === "ice-giant") return "No surface."
  if (kind === "radiated" || kind === "toxic" || kind === "inferno") return "Not a colony site."
  if (kind === "barren") return "A poor colony site."
  return "A colony site."
}
