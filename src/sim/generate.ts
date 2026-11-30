import { BODY_LABEL } from "./catalog"
import { POINT_FRIGATE } from "./content/examples"
import { PRESET_RACES, raceById } from "./content/races"
import type { RaceProfile } from "./domain"
import { generateEmpires } from "./empire/generate"
import { initialRelations } from "./diplomacy/relations"
import { hashString, mulberry32, pick, range } from "./rng"
import { bodyPosition } from "./space"
import { combatHull } from "./combat/volley"
import { deriveDesign } from "./ships/design"
import type { BodyKind, BodyState, ShipState, StarClass, StoredSystem, UniverseState } from "./types"

const SYLLABLES_A = ["Sol", "Ke", "Ar", "Vel", "Mir", "Tu", "Sa", "Or", "Ly", "Qa", "Bri", "Ner", "Hal", "Eo", "Ca"]
const SYLLABLES_B = ["ace", "ion", "is", "os", "ea", "une", "ara", "eth", "om", "ix", "en", "ora"]

const HOME_STARS: readonly StarClass[] = ["F", "G", "K"]
const WILD_STARS: readonly StarClass[] = ["M", "K", "white-dwarf", "neutron"]
const HOME_KINDS: readonly BodyKind[] = ["terran", "jungle", "ocean", "swamp"]
const NEIGHBOR_KINDS: readonly BodyKind[] = ["arid", "desert", "tundra"]

function starName(rng: () => number): string {
  return pick(rng, SYLLABLES_A) + pick(rng, SYLLABLES_B)
}

function body(
  id: string,
  name: string,
  kind: BodyKind,
  orbitAu: number,
  phase: number,
  radius: number,
  minerals: number,
  habitability: number,
  surveyed: boolean
): BodyState {
  return {
    id,
    name,
    kind,
    orbitAu,
    phase,
    angularSpeed: 0.012 / Math.sqrt(orbitAu),
    radius,
    minerals,
    habitability,
    surveyed,
    colony: null
  }
}

function craft(
  id: string,
  name: string,
  hull: ShipState["hull"],
  faction: ShipState["faction"],
  x: number,
  z: number,
  heading: number,
  hp: number
): ShipState {
  return { id, name, hull, faction, x, z, heading, speed: 0, standing: "hold", hp, hpMax: hp, shield: 0, shieldMax: 0, armor: 0, cooldown: 0 }
}

function starRadius(starClass: StarClass): number {
  if (starClass === "neutron" || starClass === "white-dwarf") return 4.2
  if (starClass === "brown-dwarf") return 5
  return 8
}

function makeSystem(id: string, name: string, starClass: StarClass, rng: () => number, settled: boolean): StoredSystem {
  const homeKind = pick(rng, HOME_KINDS)
  const neighborKind = pick(rng, NEIGHBOR_KINDS)
  const prefix = settled ? "" : `${id}-`
  const home = body(
    settled ? "home" : `${id}-prime`,
    `${name} Prime`,
    settled ? homeKind : neighborKind,
    1,
    0.15,
    3.4,
    Math.round(range(rng, 55, 88)),
    Math.round(range(rng, settled ? 78 : 40, settled ? 96 : 74)),
    settled
  )
  if (settled) {
    home.colony = { industry: 30, ratePerMinute: 20, habitatHp: 100, habitatMax: 100, garrison: 4, build: null }
  }
  const bodies: BodyState[] = [
    body(`${prefix}inner`, `${name} I`, rng() > 0.5 ? "barren" : "radiated", 0.48, Math.PI, rng() > 0.5 ? 2.1 : 2.4, Math.round(range(rng, 20, 70)), Math.round(range(rng, 4, 28)), false),
    home,
    body(`${prefix}neighbor`, `${name} II`, neighborKind, 1.85, 0.55, 2.8, Math.round(range(rng, 35, 80)), Math.round(range(rng, 42, 68)), false),
    body(`${prefix}belt`, `${name} Belt`, "asteroid-belt", 3.15, 2.2, 9, Math.round(range(rng, 60, 95)), 0, false),
    body(`${prefix}giant`, `${name} III`, rng() > 0.45 ? "gas-giant" : "ice-giant", 5.4, 3.4, 7.2, Math.round(range(rng, 10, 40)), 0, false),
    body(`${prefix}outer`, `${name} IV`, rng() > 0.5 ? "tundra" : "toxic", 8.2, 4.5, 2.6, Math.round(range(rng, 15, 60)), Math.round(range(rng, 0, 36)), false)
  ]
  const belt = bodies.find((entry) => entry.kind === "asteroid-belt")!
  const beltAt = bodyPosition(belt, 0)
  const pirate = craft(`${id}-pirate`, "Belt cutter", "pirate", "pirate", beltAt.x + 14, beltAt.z - 8, 1.2, 36)
  return {
    id,
    name,
    star: { name, starClass, radius: starRadius(starClass) },
    bodies,
    ships: [pirate]
  }
}

export function createUniverse(seed: string, commander: string, withTutorial: boolean, race: RaceProfile = PRESET_RACES[0]!): UniverseState {
  const trimmedSeed = seed.trim() || "solace"
  const rng = mulberry32(hashString(trimmedSeed))
  const home = makeSystem("home-system", starName(rng), pick(rng, HOME_STARS), rng, true)
  const catalog = [
    home,
    makeSystem("spinward", starName(rng), pick(rng, WILD_STARS), rng, false),
    makeSystem("coreward", starName(rng), pick(rng, WILD_STARS), rng, false),
    makeSystem("rimward", starName(rng), "neutron", rng, false)
  ]
  for (let arm = 1; arm <= 8; arm++) {
    catalog.push(makeSystem(`arm-${arm}`, starName(rng), pick(rng, WILD_STARS), rng, false))
  }
  const homeWorld = home.bodies.find((entry) => entry.id === "home")!
  const neighbor = home.bodies.find((entry) => entry.id === "neighbor")!
  const homeAt = bodyPosition(homeWorld, 0)
  const neighborAt = bodyPosition(neighbor, 0)
  const shipX = homeAt.x + homeWorld.radius + 11
  const shipZ = homeAt.z + 2
  const player = craft("player", "Long Watch", "starter", "player", shipX, shipZ, Math.atan2(neighborAt.x - shipX, neighborAt.z - shipZ), 100)
  const chosen = raceById(race.id) ?? race
  const fitting = { ...POINT_FRIGATE, parts: POINT_FRIGATE.parts.map((part) => ({ ...part })) }
  const hull = combatHull(deriveDesign(fitting, []), chosen.shipDefense)
  player.hp = hull.hp
  player.hpMax = hull.hpMax
  player.shield = hull.shield
  player.shieldMax = hull.shieldMax
  player.armor = hull.armor
  const empires = generateEmpires(trimmedSeed, catalog.map((system) => ({
    id: system.id,
    name: system.name,
    bodies: system.bodies.map((body) => ({
      id: body.id,
      kind: body.kind,
      minerals: body.minerals,
      habitability: body.habitability,
      radius: body.radius
    }))
  })), chosen.id)
  const playerEmpire = empires.find((empire) => empire.isPlayer)
  if (playerEmpire) {
    playerEmpire.raceId = chosen.id
    playerEmpire.name = chosen.name
    playerEmpire.personality = chosen.personality
    const homeColony = playerEmpire.colonies[0]
    if (homeColony) {
      homeColony.bodyId = homeWorld.id
      homeColony.systemId = home.id
    }
    playerEmpire.designs = [fitting]
  }

  return {
    seed: trimmedSeed,
    commander: commander.trim() || "Commander",
    universeSeconds: 0,
    systemName: home.name,
    star: home.star,
    bodies: home.bodies,
    ships: [player, ...home.ships],
    catalog,
    currentSystemId: home.id,
    playerShipId: player.id,
    homeBodyId: homeWorld.id,
    view: "helm",
    selectedId: homeWorld.id,
    yardX: 0,
    yardZ: 8,
    yardHeading: Math.PI,
    lastSurveyedId: null,
    tutorialStep: 0,
    tutorialDone: !withTutorial,
    log: [`Expedition begun in the ${home.name} system. ${chosen.name} on the point scale. Lanes at the rim lead onward.`],
    race: chosen,
    fitting,
    research: playerEmpire?.research ?? { known: [], progress: {}, selected: {}, weights: { biology: 0.125, chemistry: 0.125, computers: 0.125, construction: 0.125, "force-fields": 0.125, physics: 0.125, power: 0.125, sociology: 0.125 } },
    empires,
    relations: initialRelations(empires),
    awaySince: null
  }
}

export function bodyTitle(kind: BodyKind): string {
  return BODY_LABEL[kind]
}
