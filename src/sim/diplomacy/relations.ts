import type { Personality, Relation, Stance } from "../domain"
import { raceById } from "../content/races"
import { clamp } from "../math"

export function desireWar(personality: Personality, score: number, powerRatio: number): boolean {
  switch (personality) {
    case "warlord":
      return score <= -30 || (score < 0 && powerRatio >= 1.5)
    case "honor":
      return score <= -40
    case "trade":
      return score <= -65 && powerRatio >= 1.2
    case "science":
      return score <= -50
    case "erratic":
      return score <= -20
  }
}

function openingScore(fromRaceId: string, toRaceId: string, personality: Personality): number {
  const from = raceById(fromRaceId)
  const to = raceById(toRaceId)
  let score = 0
  if (from?.repulsive || to?.repulsive) score -= 30
  if (from?.charismatic || to?.charismatic) score += 15
  if (personality === "warlord" || from?.warlord) score -= 10
  return clamp(score, -100, 100)
}

export function initialRelations(empires: { id: string; raceId: string; personality: Personality }[]): Relation[] {
  const relations: Relation[] = []
  for (const from of empires) {
    for (const to of empires) {
      if (from.id === to.id) continue
      relations.push({
        from: from.id,
        to: to.id,
        stance: "peace",
        score: openingScore(from.raceId, to.raceId, from.personality),
        wars: 0,
        trades: 0
      })
    }
  }
  return relations
}

export function relationBetween(relations: readonly Relation[], from: string, to: string): Relation | null {
  return relations.find((entry) => entry.from === from && entry.to === to) ?? null
}

export function setStance(relations: readonly Relation[], from: string, to: string, stance: Stance): Relation[] {
  return relations.map((entry) => {
    if (entry.from !== from || entry.to !== to) return { ...entry }
    return { ...entry, stance, wars: stance === "war" ? entry.wars + 1 : entry.wars, trades: stance === "trade" ? entry.trades + 1 : entry.trades }
  })
}

export function driftRelations(relations: readonly Relation[], dtSeconds: number): Relation[] {
  const minutes = Math.max(0, dtSeconds) / 60
  return relations.map((entry) => {
    const pull = entry.stance === "war" ? -4 : entry.stance === "alliance" ? 3 : entry.stance === "trade" ? 2 : entry.stance === "truce" ? 1 : 0
    return { ...entry, score: clamp(entry.score + pull * minutes, -100, 100) }
  })
}
