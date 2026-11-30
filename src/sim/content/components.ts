import type { ComponentDef, WeaponProfile } from "../domain"

function beam(partial: Pick<WeaponProfile, "damage" | "range" | "cooldown"> & Partial<WeaponProfile>): WeaponProfile {
  return {
    mode: "beam",
    damageType: "energy",
    tracking: 0.35,
    accuracy: 0.74,
    shieldMod: 1,
    armorMod: 1,
    shots: 1,
    speed: 0,
    hp: 0,
    guidance: "dumb",
    arc: Math.PI,
    ...partial
  }
}

function missile(partial: Pick<WeaponProfile, "damage" | "range" | "cooldown" | "speed" | "hp"> & Partial<WeaponProfile>): WeaponProfile {
  return {
    mode: "missile",
    damageType: "explosive",
    tracking: 0.7,
    accuracy: 0.66,
    shieldMod: 1,
    armorMod: 1.15,
    shots: 1,
    guidance: "homing",
    arc: Math.PI * 2,
    ...partial
  }
}

export const COMPONENTS: readonly ComponentDef[] = [
  {
    id: "point-laser",
    name: "Point Laser",
    kind: "weapon",
    size: 4,
    cost: 8,
    power: -2,
    techId: null,
    weapon: beam({ damage: 8, range: 36, cooldown: 0.45, accuracy: 0.7 })
  },
  {
    id: "laser-cannon",
    name: "Laser Cannon",
    kind: "weapon",
    size: 6,
    cost: 18,
    power: -3,
    techId: "physics-laser-cannon",
    weapon: beam({ damage: 14, range: 44, cooldown: 0.5 })
  },
  {
    id: "fusion-beam",
    name: "Fusion Beam",
    kind: "weapon",
    size: 8,
    cost: 32,
    power: -5,
    techId: "physics-fusion-beam",
    weapon: beam({ damage: 22, range: 40, cooldown: 0.7, shieldMod: 1.25 })
  },
  {
    id: "tachyon-beam",
    name: "Tachyon Beam",
    kind: "weapon",
    size: 8,
    cost: 40,
    power: -5,
    techId: "physics-tachyon-beam",
    weapon: beam({ damage: 18, range: 56, cooldown: 0.55, shieldMod: 0.65, tracking: 0.5 })
  },
  {
    id: "neutron-blaster",
    name: "Neutron Blaster",
    kind: "weapon",
    size: 7,
    cost: 36,
    power: -4,
    techId: "physics-neutron-blaster",
    weapon: {
      mode: "bolt",
      damage: 16,
      damageType: "kinetic",
      range: 34,
      cooldown: 0.4,
      tracking: 0.2,
      accuracy: 0.68,
      shieldMod: 0.8,
      armorMod: 1.3,
      shots: 1,
      speed: 48,
      hp: 6,
      guidance: "dumb",
      arc: Math.PI * 0.8
    }
  },
  {
    id: "plasma-cannon",
    name: "Plasma Cannon",
    kind: "weapon",
    size: 12,
    cost: 70,
    power: -8,
    techId: "physics-plasma-cannon",
    weapon: beam({ damage: 32, range: 32, cooldown: 0.95, shieldMod: 1.35, accuracy: 0.66 })
  },
  {
    id: "phasor",
    name: "Phasor",
    kind: "weapon",
    size: 10,
    cost: 84,
    power: -6,
    techId: "physics-phasor",
    weapon: beam({ damage: 26, range: 50, cooldown: 0.58, shieldMod: 0.9, tracking: 0.55 })
  },
  {
    id: "disruptor",
    name: "Disruptor",
    kind: "weapon",
    size: 12,
    cost: 110,
    power: -7,
    techId: "physics-disruptor",
    weapon: beam({ damage: 30, range: 42, cooldown: 0.75, shieldMod: 0.45, armorMod: 0.8 })
  },
  {
    id: "death-ray",
    name: "Death Ray",
    kind: "weapon",
    size: 16,
    cost: 180,
    power: -10,
    techId: "physics-death-ray",
    weapon: beam({ damage: 48, range: 46, cooldown: 1.05, shieldMod: 0.7 })
  },
  {
    id: "stellar-converter",
    name: "Stellar Converter",
    kind: "weapon",
    size: 28,
    cost: 320,
    power: -18,
    techId: "physics-stellar-converter",
    weapon: beam({ damage: 90, range: 52, cooldown: 2.4, accuracy: 0.6, arc: Math.PI * 0.6 })
  },
  {
    id: "mauler-device",
    name: "Mauler Device",
    kind: "weapon",
    size: 18,
    cost: 240,
    power: -12,
    techId: "physics-mauler-device",
    weapon: beam({ damage: 44, range: 28, cooldown: 0.42, shieldMod: 1.4, arc: Math.PI * 0.7 })
  },
  {
    id: "nuclear-missile",
    name: "Nuclear Missile",
    kind: "weapon",
    size: 6,
    cost: 16,
    power: -1,
    techId: "chemistry-nuclear-missile",
    weapon: missile({ damage: 20, range: 70, cooldown: 1.4, speed: 16, hp: 8 })
  },
  {
    id: "merculite-missile",
    name: "Merculite Missile",
    kind: "weapon",
    size: 8,
    cost: 42,
    power: -1,
    techId: "chemistry-merculite",
    weapon: missile({ damage: 32, range: 78, cooldown: 1.5, speed: 18, hp: 14 })
  },
  {
    id: "pulson-missile",
    name: "Pulson Missile",
    kind: "weapon",
    size: 10,
    cost: 90,
    power: -2,
    techId: "chemistry-pulson",
    weapon: missile({ damage: 46, range: 84, cooldown: 1.7, speed: 20, hp: 18 })
  },
  {
    id: "zeon-missile",
    name: "Zeon Missile",
    kind: "weapon",
    size: 12,
    cost: 150,
    power: -2,
    techId: "chemistry-zeon",
    weapon: missile({ damage: 64, range: 92, cooldown: 1.8, speed: 22, hp: 24 })
  },
  {
    id: "proton-torpedo",
    name: "Proton Torpedo",
    kind: "weapon",
    size: 10,
    cost: 64,
    power: -4,
    techId: "power-proton-torpedo",
    weapon: {
      mode: "torpedo",
      damage: 36,
      damageType: "energy",
      range: 48,
      cooldown: 1.2,
      tracking: 0.25,
      accuracy: 0.7,
      shieldMod: 1.1,
      armorMod: 1.2,
      shots: 1,
      speed: 30,
      hp: 20,
      guidance: "dumb",
      arc: Math.PI * 0.5
    }
  },
  {
    id: "plasma-torpedo",
    name: "Plasma Torpedo",
    kind: "weapon",
    size: 14,
    cost: 120,
    power: -6,
    techId: "power-plasma-torpedo",
    weapon: {
      mode: "torpedo",
      damage: 54,
      damageType: "energy",
      range: 46,
      cooldown: 1.45,
      tracking: 0.3,
      accuracy: 0.68,
      shieldMod: 1.25,
      armorMod: 1.15,
      shots: 1,
      speed: 28,
      hp: 26,
      guidance: "dumb",
      arc: Math.PI * 0.5
    }
  },
  {
    id: "death-spores",
    name: "Death Spores",
    kind: "weapon",
    size: 8,
    cost: 70,
    power: -2,
    techId: "biology-death-spores",
    weapon: missile({
      damage: 18,
      range: 60,
      cooldown: 2,
      speed: 14,
      hp: 10,
      damageType: "bio",
      shieldMod: 0,
      armorMod: 0.45
    })
  },
  {
    id: "nano-disassemblers",
    name: "Nano Disassemblers",
    kind: "weapon",
    size: 8,
    cost: 130,
    power: -3,
    techId: "chemistry-nano",
    weapon: missile({ damage: 22, range: 50, cooldown: 1.6, speed: 15, hp: 12, shieldMod: 0.4, armorMod: 2.2 })
  },
  {
    id: "class-i-shield",
    name: "Class I Shield",
    kind: "shield",
    size: 4,
    cost: 12,
    power: -2,
    techId: "force-fields-class-i",
    shield: { capacity: 22, regen: 2 }
  },
  {
    id: "class-iii-shield",
    name: "Class III Shield",
    kind: "shield",
    size: 6,
    cost: 28,
    power: -3,
    techId: "force-fields-class-iii",
    shield: { capacity: 48, regen: 4 }
  },
  {
    id: "class-v-shield",
    name: "Class V Shield",
    kind: "shield",
    size: 8,
    cost: 55,
    power: -5,
    techId: "force-fields-class-v",
    shield: { capacity: 84, regen: 7 }
  },
  {
    id: "class-vii-shield",
    name: "Class VII Shield",
    kind: "shield",
    size: 12,
    cost: 100,
    power: -7,
    techId: "force-fields-class-vii",
    shield: { capacity: 130, regen: 11 }
  },
  {
    id: "class-x-shield",
    name: "Class X Shield",
    kind: "shield",
    size: 16,
    cost: 170,
    power: -9,
    techId: "force-fields-class-x",
    shield: { capacity: 190, regen: 16 }
  },
  {
    id: "titanium-plating",
    name: "Titanium Plating",
    kind: "armor",
    size: 3,
    cost: 6,
    power: 0,
    techId: null,
    armor: { amount: 14 }
  },
  {
    id: "reinforced-armor",
    name: "Reinforced Armor",
    kind: "armor",
    size: 6,
    cost: 20,
    power: 0,
    techId: "construction-reinforced-hull",
    armor: { amount: 28 }
  },
  {
    id: "heavy-armor",
    name: "Heavy Armor",
    kind: "armor",
    size: 10,
    cost: 48,
    power: 0,
    techId: "construction-heavy-armor",
    armor: { amount: 52 }
  },
  {
    id: "chemical-drive",
    name: "Chemical Drive",
    kind: "engine",
    size: 4,
    cost: 6,
    power: 4,
    techId: null,
    engine: { speed: 10, accel: 8, turn: 1.5 }
  },
  {
    id: "nuclear-drive",
    name: "Nuclear Drive",
    kind: "engine",
    size: 5,
    cost: 16,
    power: 8,
    techId: "power-nuclear-drive",
    engine: { speed: 14, accel: 10, turn: 1.35 }
  },
  {
    id: "ion-drive",
    name: "Ion Drive",
    kind: "engine",
    size: 5,
    cost: 30,
    power: 10,
    techId: "power-ion-drive",
    engine: { speed: 18, accel: 12, turn: 1.55 }
  },
  {
    id: "anti-matter-drive",
    name: "Anti-Matter Drive",
    kind: "engine",
    size: 6,
    cost: 55,
    power: 14,
    techId: "power-anti-matter-drive",
    engine: { speed: 23, accel: 14, turn: 1.4 }
  },
  {
    id: "hyper-drive",
    name: "Hyper Drive",
    kind: "engine",
    size: 7,
    cost: 90,
    power: 16,
    techId: "power-hyper-drive",
    engine: { speed: 28, accel: 16, turn: 1.3 }
  },
  {
    id: "interphased-drive",
    name: "Interphased Drive",
    kind: "engine",
    size: 8,
    cost: 150,
    power: 18,
    techId: "power-interphased-drive",
    engine: { speed: 34, accel: 18, turn: 1.45 }
  },
  {
    id: "electronic-computer",
    name: "Electronic Computer",
    kind: "computer",
    size: 2,
    cost: 10,
    power: -1,
    techId: "computers-electronic",
    computer: { attack: 1, ecm: 0 }
  },
  {
    id: "optronic-computer",
    name: "Optronic Computer",
    kind: "computer",
    size: 2,
    cost: 22,
    power: -1,
    techId: "computers-optronic",
    computer: { attack: 2, ecm: 1 }
  },
  {
    id: "positronic-computer",
    name: "Positronic Computer",
    kind: "computer",
    size: 3,
    cost: 48,
    power: -2,
    techId: "computers-positronic",
    computer: { attack: 3, ecm: 1 }
  },
  {
    id: "cybertronic-computer",
    name: "Cybertronic Computer",
    kind: "computer",
    size: 3,
    cost: 80,
    power: -2,
    techId: "computers-cybertronic",
    computer: { attack: 4, ecm: 2 }
  },
  {
    id: "achilles-targeting",
    name: "Achilles Targeting",
    kind: "computer",
    size: 3,
    cost: 110,
    power: -2,
    techId: "computers-achilles",
    computer: { attack: 6, ecm: 1 }
  },
  {
    id: "oracle-interface",
    name: "Oracle Interface",
    kind: "computer",
    size: 4,
    cost: 150,
    power: -3,
    techId: "computers-oracle",
    computer: { attack: 5, ecm: 3 }
  },
  {
    id: "point-defense",
    name: "Point Defense",
    kind: "pd",
    size: 4,
    cost: 18,
    power: -2,
    techId: "construction-missile-base",
    pd: { damage: 7, range: 22, cooldown: 0.35, tracking: 0.6 }
  },
  {
    id: "lightning-field",
    name: "Lightning Field",
    kind: "special",
    size: 8,
    cost: 140,
    power: -6,
    techId: "force-fields-lightning",
    special: { key: "pd-aura", amount: 10 }
  },
  {
    id: "battle-pods",
    name: "Battle Pods",
    kind: "special",
    size: 0,
    cost: 40,
    power: 0,
    techId: "construction-battle-pods",
    special: { key: "space", amount: 12 }
  },
  {
    id: "cloaking-device",
    name: "Cloaking Device",
    kind: "special",
    size: 6,
    cost: 70,
    power: -4,
    techId: "force-fields-cloaking",
    special: { key: "cloak", amount: 1 }
  },
  {
    id: "hard-shields",
    name: "Hard Shields",
    kind: "special",
    size: 4,
    cost: 60,
    power: -2,
    techId: "force-fields-hard-shields",
    special: { key: "shield-harden", amount: 0.2 }
  },
  {
    id: "damper-field",
    name: "Damper Field",
    kind: "special",
    size: 5,
    cost: 90,
    power: -3,
    techId: "force-fields-damper",
    special: { key: "damper", amount: 0.12 }
  },
  {
    id: "energy-absorber",
    name: "Energy Absorber",
    kind: "special",
    size: 5,
    cost: 80,
    power: 2,
    techId: "power-energy-absorber",
    special: { key: "absorber", amount: 0.25 }
  },
  {
    id: "high-energy-focus",
    name: "High Energy Focus",
    kind: "special",
    size: 4,
    cost: 85,
    power: -3,
    techId: "power-high-energy-focus",
    special: { key: "beam-focus", amount: 0.15 }
  },
  {
    id: "emissions-guidance",
    name: "Emissions Guidance",
    kind: "special",
    size: 2,
    cost: 36,
    power: -1,
    techId: "computers-emissions-guidance",
    special: { key: "missile-tracking", amount: 0.2 }
  },
  {
    id: "rangemaster",
    name: "Rangemaster Unit",
    kind: "special",
    size: 2,
    cost: 70,
    power: -1,
    techId: "computers-rangemaster",
    special: { key: "accuracy", amount: 0.08 }
  },
  {
    id: "battle-scanner",
    name: "Battle Scanner",
    kind: "special",
    size: 2,
    cost: 24,
    power: -1,
    techId: "computers-neural-scanner",
    special: { key: "scanner", amount: 1 }
  },
  {
    id: "damage-control",
    name: "Damage Control",
    kind: "special",
    size: 3,
    cost: 40,
    power: -1,
    techId: "construction-damage-control",
    special: { key: "repair", amount: 0.2 }
  }
]

export function componentById(id: string): ComponentDef | null {
  return COMPONENTS.find((entry) => entry.id === id) ?? null
}
