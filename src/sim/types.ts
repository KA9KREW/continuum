import type { Empire, RaceProfile, Relation, ResearchState, ShipDesignDraft, WeaponProfile } from "./domain"

export type StarClass =
  | "O"
  | "B"
  | "A"
  | "F"
  | "G"
  | "K"
  | "M"
  | "brown-dwarf"
  | "white-dwarf"
  | "neutron"
  | "black-hole"

export type BodyKind =
  | "asteroid-belt"
  | "gas-giant"
  | "ice-giant"
  | "barren"
  | "radiated"
  | "toxic"
  | "inferno"
  | "desert"
  | "arid"
  | "tundra"
  | "ocean"
  | "swamp"
  | "jungle"
  | "terran"

export type Standing = "hold" | "patrol" | "mine"
export type ViewMode = "helm" | "map" | "yard"
export type Hull = "starter" | "scout" | "pirate"
export type Faction = "player" | "pirate"

export interface ColonyState {
  industry: number
  ratePerMinute: number
  habitatHp: number
  habitatMax: number
  garrison: number
  build: null | { hull: "scout"; progress: number; time: number }
}

export interface BodyState {
  id: string
  name: string
  kind: BodyKind
  orbitAu: number
  phase: number
  angularSpeed: number
  radius: number
  minerals: number
  habitability: number
  surveyed: boolean
  colony: ColonyState | null
}

export interface ShipState {
  id: string
  name: string
  hull: Hull
  faction: Faction
  x: number
  z: number
  heading: number
  speed: number
  standing: Standing
  hp: number
  hpMax: number
  shield: number
  shieldMax: number
  armor: number
  cooldown: number
  /** Weapons copied from the committed fitting. The battle step reads these. */
  weapons?: { componentId: string; profile: WeaponProfile }[]
}

export interface StoredSystem {
  id: string
  name: string
  star: StarState
  bodies: BodyState[]
  ships: ShipState[]
}

export interface StarState {
  name: string
  starClass: StarClass
  radius: number
}

export interface UniverseState {
  seed: string
  commander: string
  universeSeconds: number
  systemName: string
  star: StarState
  bodies: BodyState[]
  ships: ShipState[]
  catalog: StoredSystem[]
  currentSystemId: string
  playerShipId: string
  homeBodyId: string
  view: ViewMode
  selectedId: string | null
  yardX: number
  yardZ: number
  yardHeading: number
  lastSurveyedId: string | null
  tutorialStep: number
  tutorialDone: boolean
  log: string[]
  race: RaceProfile
  fitting: ShipDesignDraft
  research: ResearchState
  empires: Empire[]
  relations: Relation[]
  /** Wall-clock milliseconds when the commander left the seat. Null while seated. */
  awaySince: number | null
  /** An archive boot. Autosave and quit must not touch the live save. */
  offline?: boolean
}

export interface Intent {
  thrust: number
  turn: number
  survey: boolean
  bombard: boolean
  queueScout: boolean
  colonize: boolean
  jump: boolean
  fire: boolean
  standing: Standing | null
  toggleMap: boolean
  toggleYard: boolean
  selectId?: string | null
}
