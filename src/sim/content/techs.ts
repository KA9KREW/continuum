import type { TechDef, TechField } from "../domain"

type Row = [tier: number, slug: string, name: string, optional: boolean, summary: string]

function chain(field: TechField, rows: readonly Row[]): TechDef[] {
  const drafts: TechDef[] = rows.map(([tier, slug, name, optional, summary]) => ({
    id: `${field}-${slug}`,
    field,
    tier,
    name,
    cost: 50 * tier * tier,
    requires: [],
    optional,
    summary
  }))
  const mains = drafts.filter((tech) => !tech.optional)
  for (const tech of drafts) {
    const previous = [...mains].reverse().find((main) => main.tier < tech.tier)
    tech.requires = previous ? [previous.id] : []
  }
  return drafts
}

export const TECHS: readonly TechDef[] = [
  ...chain("physics", [
    [1, "laser-cannon", "Laser Cannon", false, "A coherent energy beam. The first real ship weapon."],
    [2, "fusion-beam", "Fusion Beam", false, "A hotter beam that punishes shields."],
    [3, "tachyon-beam", "Tachyon Beam", false, "A fast beam that slips partway through shields."],
    [3, "neutron-blaster", "Neutron Blaster", true, "A short-range kinetic pulse from the same physics."],
    [4, "plasma-cannon", "Plasma Cannon", false, "Slow, heavy plasma. Devastating inside its range."],
    [5, "phasor", "Phasor", false, "A refined beam with better reach and a shorter cycle."],
    [6, "disruptor", "Disruptor", false, "Strips shields harder than it burns armor."],
    [7, "death-ray", "Death Ray", false, "A late beam that keeps hurting after the shield fails."],
    [8, "stellar-converter", "Stellar Converter", false, "Turns a star's trick into a siege weapon."],
    [9, "mauler-device", "Mauler Device", false, "A brutal close weapon for ships that can survive the range."]
  ]),
  ...chain("power", [
    [1, "nuclear-drive", "Nuclear Drive", false, "A reliable torch. Faster than chemical rockets."],
    [2, "ion-drive", "Ion Drive", false, "Efficient thrust and a tighter turn."],
    [3, "anti-matter-drive", "Anti-Matter Drive", false, "A war drive. Speed starts to decide battles."],
    [4, "hyper-drive", "Hyper Drive", false, "Fleet speed for crossing a system with intent."],
    [4, "proton-torpedo", "Proton Torpedo", true, "A fast ship-killer that does not care about beams."],
    [5, "plasma-torpedo", "Plasma Torpedo", true, "A heavier torpedo for cruisers and above."],
    [6, "interphased-drive", "Interphased Drive", false, "The last word in sublight. Hard to catch, hard to flee."],
    [7, "energy-absorber", "Energy Absorber", false, "Incoming energy feeds the shields."],
    [8, "high-energy-focus", "High Energy Focus", false, "Beam mounts hit harder for the same space."]
  ]),
  ...chain("construction", [
    [1, "reinforced-hull", "Reinforced Hull", false, "Denser structure and the first real armor belt."],
    [2, "automated-factory", "Automated Factory", false, "Colony industry that does not blink when you log off."],
    [3, "heavy-armor", "Heavy Armor", false, "A second armor belt and the cruiser hull."],
    [4, "missile-base", "Missile Base", false, "A pad battery that answers ships in low orbit."],
    [5, "robo-miners", "Robo-Miners", false, "Pulls industry out of poor rock."],
    [5, "battle-pods", "Battle Pods", true, "Extra space on a hull, paid for in mass."],
    [6, "damage-control", "Advanced Damage Control", false, "Keeps mounts and engines alive longer. Unlocks the battleship."],
    [7, "titan", "Titan Construction", false, "A hull that carries a fleet's worth of guns."],
    [8, "doom-star", "Doom Star Construction", false, "The siege hull. Slow, huge, and very hard to trade with."],
    [9, "star-fortress", "Star Fortress", false, "A system defense that is a colony building, not a ship."]
  ]),
  ...chain("force-fields", [
    [1, "class-i", "Class I Shield", false, "A bubble. Enough to spoil a pirate's first pass."],
    [2, "class-iii", "Class III Shield", false, "A combat shield for frigates and destroyers."],
    [3, "class-v", "Class V Shield", false, "Cruiser-grade shields with a faster recharge."],
    [3, "radiation-shield", "Planetary Radiation Shield", true, "A colony shield against bombardment."],
    [4, "class-vii", "Class VII Shield", false, "Capital shields."],
    [4, "cloaking", "Cloaking Device", true, "Harder to target until the ship fires."],
    [5, "hard-shields", "Hard Shields", false, "Shields take less from the same hit."],
    [6, "class-x", "Class X Shield", false, "The thickest bubble in the tree."],
    [7, "damper", "Damper Field", false, "A field that bleeds incoming damage."],
    [8, "lightning", "Lightning Field", false, "A close aura that swats missiles and fighters."]
  ]),
  ...chain("computers", [
    [1, "electronic", "Electronic Computer", false, "A firing computer. Beams start to earn their space."],
    [2, "optronic", "Optronic Computer", false, "Better tracking and a first electronic-countermeasures suite."],
    [2, "research-lab", "Research Laboratory", true, "A colony lab. Research keeps training while you are away."],
    [3, "neural-scanner", "Neural Scanner", false, "Reads a fight. Battle scanners and better target choice."],
    [4, "positronic", "Positronic Computer", false, "A war computer for cruisers."],
    [5, "cybertronic", "Cybertronic Computer", false, "High tracking and a stronger jammer."],
    [5, "emissions-guidance", "Emissions Guidance", true, "Missiles and torpedoes hold a lock longer."],
    [6, "achilles", "Achilles Targeting", false, "A computer that hunts a single ship until it dies."],
    [7, "oracle", "Oracle Interface", false, "Predicts maneuver. ECM and accuracy both climb."],
    [8, "rangemaster", "Rangemaster Unit", false, "Extends practical gunnery range."]
  ]),
  ...chain("biology", [
    [1, "hydroponic", "Hydroponic Farm", false, "Food that does not depend on a kind climate."],
    [2, "biospheres", "Biospheres", false, "Raises the number of people a poor world can hold."],
    [3, "soil-enrichment", "Soil Enrichment", false, "A permanent lift to a colony's food."],
    [4, "cloning", "Cloning Center", false, "Population growth that continues on the clock."],
    [5, "terraforming", "Terraforming", false, "Shifts a world's class toward a place your people can live."],
    [5, "death-spores", "Death Spores", true, "A bio weapon that ignores shields and murders crews."],
    [6, "evolutionary", "Evolutionary Mutation", false, "Colonists adapt. Habitability bites less."],
    [7, "antidote", "Universal Antidote", false, "Death spores and toxic worlds lose their teeth."],
    [8, "heightened", "Heightened Intelligence", false, "A late, broad gift to research."]
  ]),
  ...chain("chemistry", [
    [1, "nuclear-missile", "Nuclear Missile", false, "The first homing weapon. Point defense exists to answer it."],
    [2, "fuel-cells", "Standard Fuel Cells", false, "Longer legs for missiles and for the fleet."],
    [3, "pollution-processor", "Pollution Processor", false, "Industry without choking the colony."],
    [4, "merculite", "Merculite Missile", false, "A faster missile with a thicker body."],
    [5, "deuterium", "Deuterium Fuel", false, "Cleaner, denser fuel. Less pollution per job."],
    [6, "pulson", "Pulson Missile", false, "A heavy missile for destroyers and cruisers."],
    [7, "iridium", "Iridium Fuel", false, "War fuel. Range and endurance."],
    [8, "zeon", "Zeon Missile", false, "The late missile. Point defense has to work to stop it."],
    [9, "tritium", "Tritium Fuel", false, "The last fuel. Jobs and flights cost less endurance."],
    [9, "nano", "Nano Disassemblers", true, "A chemistry weapon that eats armor."]
  ]),
  ...chain("sociology", [
    [1, "space-academy", "Space Academy", false, "Crews, marines, and a colony that can train them."],
    [2, "xeno-relations", "Xeno Relations", false, "First contact that does not start at a gun."],
    [3, "alien-management", "Alien Management", false, "Conquered colonies stay productive."],
    [4, "espionage", "Espionage", false, "A spy network. Steals research progress and looks at fleets."],
    [5, "galactic-currency", "Galactic Currency", false, "Taxes and treaties that pay."],
    [6, "federation", "Federation", false, "Alliances that hold. Morale rises in peacetime."],
    [7, "advanced-espionage", "Advanced Espionage", false, "Spies that survive a counterintelligence empire."],
    [8, "unification", "Galactic Unification", false, "A late social technology. Standings and morale both move."]
  ])
]

export function techById(id: string): TechDef | null {
  return TECHS.find((tech) => tech.id === id) ?? null
}

export function techsInField(field: TechField): TechDef[] {
  return TECHS.filter((tech) => tech.field === field)
}
