import { TECH_FIELDS, type RaceProfile, type ResearchState, type TechDef, type TechField } from "../domain"
import { TECHS, techById } from "../content/techs"

function equalWeights(): Record<TechField, number> {
  const weights = {} as Record<TechField, number>
  for (const field of TECH_FIELDS) weights[field] = 1 / TECH_FIELDS.length
  return weights
}

function copyState(state: ResearchState): ResearchState {
  return {
    known: [...state.known],
    progress: { ...state.progress },
    selected: { ...state.selected },
    weights: { ...state.weights },
    ...(state.idle ? { idle: true } : {})
  }
}

export function blankResearch(): ResearchState {
  return { known: [], progress: {}, selected: {}, weights: equalWeights() }
}

export function availableTechs(state: ResearchState, race: RaceProfile): TechDef[] {
  const known = new Set(state.known)
  return TECHS.filter((tech) => {
    if (known.has(tech.id)) return false
    if (race.uncreative && tech.optional) return false
    return tech.requires.every((id) => known.has(id))
  })
}

export function selectProject(state: ResearchState, techId: string, race: RaceProfile): ResearchState {
  const next = copyState(state)
  const tech = techById(techId)
  if (!tech || !availableTechs(state, race).some((entry) => entry.id === techId)) return next
  next.selected[tech.field] = techId
  delete next.idle
  return next
}

/** Drop the project in one field. Points already spent stay spent. The tech is not granted. */
export function clearProject(state: ResearchState, field: TechField): ResearchState {
  const next = copyState(state)
  delete next.selected[field]
  next.idle = true
  return next
}

function share(state: ResearchState, field: TechField): number {
  const sum = TECH_FIELDS.reduce((total, key) => total + Math.max(0, state.weights[key] ?? 0), 0)
  if (sum <= 0) return 1 / TECH_FIELDS.length
  return Math.max(0, state.weights[field] ?? 0) / sum
}

function discover(next: ResearchState, tech: TechDef, race: RaceProfile, found: TechDef[]): void {
  const gain = [tech]
  if (race.creative) {
    for (const other of TECHS) {
      if (other.field === tech.field && other.tier === tech.tier && other.id !== tech.id) gain.push(other)
    }
  }
  for (const item of gain) {
    if (next.known.includes(item.id)) continue
    next.known.push(item.id)
    found.push(item)
  }
  if (next.selected[tech.field] && next.known.includes(next.selected[tech.field]!)) delete next.selected[tech.field]
}

export function investResearch(state: ResearchState, points: number, race: RaceProfile): { state: ResearchState; discovered: TechDef[] } {
  const next = copyState(state)
  const discovered: TechDef[] = []
  const bonus = race.research * (race.lucky ? 1.05 : 1)
  for (const field of TECH_FIELDS) {
    const selectedId = next.selected[field]
    if (!selectedId) continue
    const tech = techById(selectedId)
    if (!tech || next.known.includes(tech.id)) continue
    if (race.uncreative && tech.optional) continue
    if (!tech.requires.every((id) => next.known.includes(id))) continue
    const gained = points * share(state, field) * bonus
    next.progress[tech.id] = (next.progress[tech.id] ?? 0) + gained
    if (next.progress[tech.id]! >= tech.cost) discover(next, tech, race, discovered)
  }
  return { state: next, discovered }
}
