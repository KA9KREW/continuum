import type { BodyKind } from "./types"

export const TECH_FIELDS = [
  "biology",
  "chemistry",
  "computers",
  "construction",
  "force-fields",
  "physics",
  "power",
  "sociology"
] as const

export type TechField = (typeof TECH_FIELDS)[number]

export type DamageType = "energy" | "kinetic" | "explosive" | "bio"
export type WeaponMode = "beam" | "bolt" | "missile" | "torpedo"
export type ComponentKind = "weapon" | "shield" | "armor" | "engine" | "computer" | "special" | "pd"
export type Guidance = "dumb" | "homing"
export type Personality = "honor" | "warlord" | "trade" | "science" | "erratic"
export type Stance = "war" | "peace" | "truce" | "trade" | "alliance"
export type ProductionKind = "building" | "ship" | "trade" | "garrison"

export type AttributeKey =
  | "growth"
  | "farming"
  | "industry"
  | "research"
  | "money"
  | "shipAttack"
  | "shipDefense"
  | "ground"
  | "spy"

export type RaceSpecialId =
  | "lithovore"
  | "creative"
  | "uncreative"
  | "repulsive"
  | "charismatic"
  | "telepathic"
  | "lucky"
  | "omniscient"
  | "stealthy"
  | "warlord"
  | "low-g"
  | "rich-home"
  | "poor-home"
  | "artifacts"
  | "cybernetic"
  | "tolerant"
  | "aquatic"
  | "unity"

export interface WeaponProfile {
  mode: WeaponMode
  damage: number
  damageType: DamageType
  range: number
  cooldown: number
  tracking: number
  accuracy: number
  shieldMod: number
  armorMod: number
  shots: number
  speed: number
  hp: number
  guidance: Guidance
  arc: number
}

export interface ComponentDef {
  id: string
  name: string
  kind: ComponentKind
  size: number
  cost: number
  /** Positive numbers generate power. Negative numbers consume it. */
  power: number
  techId: string | null
  weapon?: WeaponProfile
  shield?: { capacity: number; regen: number }
  armor?: { amount: number }
  engine?: { speed: number; accel: number; turn: number }
  computer?: { attack: number; ecm: number }
  pd?: { damage: number; range: number; cooldown: number; tracking: number }
  special?: { key: string; amount: number }
}

export interface HullDef {
  id: string
  name: string
  space: number
  command: number
  structure: number
  evasion: number
  turn: number
  mass: number
  cost: number
  techId: string | null
}

export interface TechDef {
  id: string
  field: TechField
  tier: number
  name: string
  cost: number
  requires: string[]
  optional: boolean
  summary: string
}

export interface BuildingDef {
  id: string
  name: string
  cost: number
  techId: string | null
  upkeep: number
  limit: number
  food: number
  industry: number
  research: number
  pollution: number
  morale: number
  defense: number
  housing: number
  growth: number
  mineral: number
}

export interface RaceProfile {
  id: string
  name: string
  blurb: string
  color: string
  personality: Personality
  homeBias: BodyKind
  attributes: Record<AttributeKey, number>
  specials: RaceSpecialId[]
  cost: number
  growth: number
  farming: number
  industry: number
  research: number
  money: number
  shipAttack: number
  shipDefense: number
  ground: number
  spy: number
  diplomacy: number
  creative: boolean
  uncreative: boolean
  lithovore: boolean
  aquatic: boolean
  cybernetic: boolean
  tolerant: boolean
  repulsive: boolean
  charismatic: boolean
  telepathic: boolean
  lucky: boolean
  omniscient: boolean
  stealthy: boolean
  warlord: boolean
  lowG: boolean
  artifacts: boolean
  richHome: boolean
  poorHome: boolean
  unity: boolean
}

export interface ShipDesignDraft {
  id: string
  name: string
  hullId: string
  parts: { slot: string; componentId: string }[]
}

export interface ResearchState {
  known: string[]
  progress: Record<string, number>
  selected: Partial<Record<TechField, string>>
  weights: Record<TechField, number>
  /** Set when the commander clears a project. The clock does not choose a replacement. */
  idle?: boolean
}

export interface ProductionJob {
  id: string
  kind: ProductionKind
  targetId: string
  cost: number
  spent: number
  duration: number
  elapsed: number
}

export interface ColonySite {
  kind: BodyKind
  minerals: number
  habitability: number
  radius: number
}

export interface ColonySheet extends ColonySite {
  systemId: string
  bodyId: string
}

export interface ColonyEconomy {
  id: string
  bodyId: string
  systemId: string
  ownerId: string
  population: number
  maxPopulation: number
  allocation: { food: number; industry: number; research: number }
  stockpile: { food: number; industry: number; research: number }
  pollution: number
  morale: number
  buildings: { id: string; count: number }[]
  queue: ProductionJob[]
  treasury: number
}

export interface DesignStats {
  valid: boolean
  errors: string[]
  spaceUsed: number
  spaceMax: number
  powerGenerated: number
  powerUsed: number
  powerRatio: number
  cost: number
  command: number
  structure: number
  armor: number
  shield: number
  shieldRegen: number
  speed: number
  accel: number
  turn: number
  evasion: number
  attack: number
  ecm: number
  mass: number
  pd: { damage: number; range: number; cooldown: number; tracking: number } | null
  weapons: { componentId: string; profile: WeaponProfile }[]
  specials: { key: string; amount: number }[]
}

export type PlayerPosture = "hold" | "follow" | "home"

export interface Fleet {
  id: string
  empireId: string
  systemId: string
  ships: { designId: string; count: number }[]
  order: "defend" | "patrol" | "invade" | "raid"
  targetSystemId: string | null
  /** Seconds already spent on the current transit. Holding fleets stay at 0. */
  elapsed: number
  /** Player fleet only. CPU fleets leave this unset and keep order. */
  posture?: PlayerPosture
}

export interface Empire {
  id: string
  name: string
  raceId: string
  isPlayer: boolean
  personality: Personality
  research: ResearchState
  treasury: number
  colonies: ColonyEconomy[]
  designs: ShipDesignDraft[]
  fleets: Fleet[]
}

export interface Relation {
  from: string
  to: string
  stance: Stance
  score: number
  wars: number
  trades: number
}

export type CombatOrder =
  | { kind: "attack"; targetId: string | null }
  | { kind: "escort"; targetId: string }
  | { kind: "hold" }
  | { kind: "retreat"; heading: number }
  | { kind: "flank"; targetId: string | null }
  | { kind: "focus"; targetId: string }

export interface MountState {
  id: string
  componentId: string
  arcCenter: number
  arcWidth: number
  cooldown: number
  timer: number
  integrity: number
  disabled: boolean
}

export interface BattleShip {
  id: string
  empireId: string
  name: string
  designId: string
  x: number
  z: number
  heading: number
  speed: number
  turnRate: number
  accel: number
  maxSpeed: number
  mass: number
  evasion: number
  ecm: number
  computer: number
  shield: number
  shieldMax: number
  shieldRegen: number
  armor: number
  armorMax: number
  structure: number
  structureMax: number
  powerRatio: number
  mounts: MountState[]
  pd: { damage: number; range: number; cooldown: number; tracking: number; timer: number } | null
  alive: boolean
  order: CombatOrder
  targetId: string | null
  morale: number
}

export interface Projectile {
  id: string
  ownerId: string
  empireId: string
  kind: "bolt" | "missile" | "torpedo"
  x: number
  z: number
  heading: number
  speed: number
  damage: number
  damageType: DamageType
  shieldMod: number
  armorMod: number
  tracking: number
  hp: number
  targetId: string | null
  ttl: number
  guidance: Guidance
}

export interface CombatEvent {
  time: number
  kind: "fire" | "hit" | "miss" | "pd" | "destroy" | "retreat" | "system" | "victory"
  text: string
  actorId?: string
  targetId?: string
  amount?: number
}

export interface BattleSpawn {
  id: string
  name: string
  empireId: string
  x: number
  z: number
  heading: number
  design: DesignStats
  shipAttack: number
  shipDefense: number
}

export interface HitSpec {
  damage: number
  damageType: DamageType
  shieldMod: number
  armorMod: number
}

export interface BattleCommand {
  shipId: string
  order: CombatOrder
}

export interface BattleState {
  seed: number
  rng: number
  time: number
  ships: BattleShip[]
  projectiles: Projectile[]
  log: CombatEvent[]
  outcome: null | { winnerEmpireId: string | null; reason: string }
  /** While set, the player empire deals no damage and takes none. CPU and pirates still hit each other. */
  shieldPlayer?: boolean
}
