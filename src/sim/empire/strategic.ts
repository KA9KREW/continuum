import type { ColonySheet, Empire, RaceProfile, Relation } from "../domain"
import { raceById } from "../content/races"
import { stepColony } from "../colony/economy"
import { desireWar, driftRelations, setStance } from "../diplomacy/relations"
import { availableTechs, investResearch, selectProject } from "../research/engine"

export interface EmpireStep {
  empires: Empire[]
  relations: Relation[]
  events: string[]
}

function cloneEmpire(empire: Empire): Empire {
  return {
    ...empire,
    research: {
      known: [...empire.research.known],
      progress: { ...empire.research.progress },
      selected: { ...empire.research.selected },
      weights: { ...empire.research.weights }
    },
    colonies: empire.colonies.map((colony) => ({
      ...colony,
      allocation: { ...colony.allocation },
      stockpile: { ...colony.stockpile },
      buildings: colony.buildings.map((entry) => ({ ...entry })),
      queue: colony.queue.map((job) => ({ ...job }))
    })),
    designs: empire.designs.map((design) => ({ ...design, parts: design.parts.map((part) => ({ ...part })) })),
    fleets: empire.fleets.map((fleet) => ({ ...fleet, ships: fleet.ships.map((ship) => ({ ...ship })) }))
  }
}

export function stepEmpires(
  empires: readonly Empire[],
  relations: readonly Relation[],
  sheets: readonly ColonySheet[],
  dtSeconds: number,
  raceOf: (empire: Empire) => RaceProfile | null = (empire) => raceById(empire.raceId)
): EmpireStep {
  const events: string[] = []
  let nextRelations = driftRelations(relations, dtSeconds)
  const nextEmpires = empires.map((empire) => {
    const copy = cloneEmpire(empire)
    const race = raceOf(copy)
    if (!race) return copy
    let researchPoints = 0
    copy.colonies = copy.colonies.map((colony) => {
      const sheet = sheets.find((entry) => entry.systemId === colony.systemId && entry.bodyId === colony.bodyId)
      if (!sheet) return colony
      const ticked = stepColony(colony, race, sheet, dtSeconds)
      researchPoints += ticked.output.research
      if (ticked.output.industry > 0) events.push(`${copy.name} industry advanced on ${colony.bodyId}.`)
      return ticked.colony
    })
    if (!Object.values(copy.research.selected).some(Boolean)) {
      const nextTech = availableTechs(copy.research, race)[0]
      if (nextTech) copy.research = selectProject(copy.research, nextTech.id, race)
    }
    if (researchPoints > 0) {
      const invested = investResearch(copy.research, researchPoints, race)
      copy.research = invested.state
      for (const tech of invested.discovered) events.push(`${copy.name} discovered ${tech.name}.`)
    }
    return copy
  })

  for (const empire of nextEmpires) {
    if (empire.isPlayer) continue
    for (const other of nextEmpires) {
      if (other.id === empire.id) continue
      const standing = nextRelations.find((entry) => entry.from === empire.id && entry.to === other.id)
      if (!standing || standing.stance === "war") continue
      if (desireWar(empire.personality, standing.score, 1)) {
        nextRelations = setStance(nextRelations, empire.id, other.id, "war")
        events.push(`${empire.name} declares war on ${other.name}.`)
      }
    }
  }

  return { empires: nextEmpires, relations: nextRelations, events }
}
