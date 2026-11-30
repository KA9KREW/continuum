import { BODY_LABEL } from "../sim/catalog"
import { colonyIndustryPerSecond, formatElapsed } from "../sim/away"
import { activeColony } from "../sim/colony/active"
import { BUILDINGS, buildingById } from "../sim/content/buildings"
import { COMPONENTS } from "../sim/content/components"
import { HULLS, hullById } from "../sim/content/hulls"
import { SPECIALS } from "../sim/content/races"
import { techById, techsInField } from "../sim/content/techs"
import { TECH_FIELDS, type ColonyEconomy, type ResearchState, type ShipDesignDraft } from "../sim/domain"
import { normalizeAllocation } from "../sim/colony/economy"
import { relationBetween } from "../sim/diplomacy/relations"
import { deriveDesign } from "../sim/ships/design"
import { colonyChoice, helmOpenSiteLine, helmUnsettledSites, type ColonyChoice } from "../sim/chart"
import { bodyPosition, distance, gatesFor, playerShip } from "../sim/space"
import type { UniverseState } from "../sim/types"

export type DeskTab = "race" | "fit" | "research" | "colony" | "map" | "standings"

function esc(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
}

function known(state: UniverseState, techId: string | null): boolean {
  return techId == null || state.research.known.includes(techId)
}

export function deskHtml(state: UniverseState, tab: DeskTab, draft: ShipDesignDraft, picked: string | null = null): string {
  if (tab === "race") return racePage(state)
  if (tab === "fit") return fitPage(state, draft)
  if (tab === "research") return researchPage(state)
  if (tab === "colony") return colonyPage(state)
  if (tab === "map") return mapPage(state)
  return standingsPage(state, picked)
}

function racePage(state: UniverseState): string {
  const race = state.race
  const specials = race.specials.length ? race.specials.join(", ") : "none"
  const scale = SPECIALS.map((entry) => `${esc(entry.name)} ${entry.cost >= 0 ? "+" : ""}${entry.cost}`).join(" · ")
  return `
    <div class="kicker">Race</div>
    <h2>${esc(race.name)}</h2>
    <p>${esc(race.blurb)}</p>
    <p>Point cost ${race.cost}. Specials: ${esc(specials)}. Stored with this save.</p>
    <p>The scale, so a custom people stays visible: ${scale}.</p>
    <button data-action="desk:close" type="button">Close</button>`
}

function fitPage(state: UniverseState, draft: ShipDesignDraft): string {
  const stats = deriveDesign(draft, state.research.known)
  const hulls = HULLS.filter((hull) => known(state, hull.techId))
    .map((hull) => `<button data-action="fit-hull:${hull.id}" type="button" class="${draft.hullId === hull.id ? "is-on" : ""}">${esc(hull.name)} ${hull.space}</button>`)
    .join("")
  const modules = COMPONENTS.filter((part) => known(state, part.techId))
    .map((part) => `<button data-action="fit-add:${part.id}" type="button">${esc(part.name)} ${part.size}</button>`)
    .join("")
  const mounted = draft.parts
    .map((part) => `<button data-action="fit-drop:${esc(part.slot)}" type="button">${esc(part.componentId)} ×</button>`)
    .join("")
  const readout = stats.valid
    ? `Space ${stats.spaceUsed}/${stats.spaceMax}. Power ${stats.powerGenerated}/${stats.powerUsed} (${Math.round(stats.powerRatio * 100)}%). Weapons ${stats.weapons.length}. Shield ${Math.round(stats.shield)}. Armor ${Math.round(stats.armor)}. Speed ${stats.speed.toFixed(1)}.`
    : stats.errors.join(" ")
  return `
    <div class="kicker">Fitting</div>
    <h2>${esc(draft.name)}</h2>
    <p class="${stats.valid ? "" : "bad"}">${esc(readout)}</p>
    <div class="section-label">Hull</div>
    <div class="actions">${hulls}</div>
    <div class="section-label">Mounted</div>
    <div class="actions">${mounted || "<span>Empty rack</span>"}</div>
    <div class="section-label">Modules the known tech allows</div>
    <div class="actions">${modules}</div>
    <div class="actions">
      <button data-action="fit-commit" type="button" ${stats.valid ? "" : "disabled"}>Commit fitting</button>
      <button data-action="desk:close" type="button">Close</button>
    </div>`
}

function researchPage(state: UniverseState): string {
  const rows = TECH_FIELDS.map((field) => {
    const selected = state.research.selected[field]
    const tech = selected ? techById(selected) : null
    const progress = tech ? (state.research.progress[tech.id] ?? 0) : 0
    const weight = Math.round((state.research.weights[field] ?? 0) * 100)
    const choices = techsInField(field)
      .filter((entry) => !state.research.known.includes(entry.id))
      .filter((entry) => !state.race.uncreative || !entry.optional)
      .filter((entry) => entry.requires.every((id) => state.research.known.includes(id)))
      .map((entry) => `<button data-action="research:${entry.id}" type="button" class="${selected === entry.id ? "is-on" : ""}">${esc(entry.name)}</button>`)
      .join("")
    const line = tech ? `${esc(tech.name)} ${progress.toFixed(0)}/${tech.cost}` : "No project"
    return `
      <article class="swatch">
        <h3>${esc(field)} · ${weight}%</h3>
        <p>${line}</p>
        <div class="actions">
          <button data-action="weight:${field}:-1" type="button">−</button>
          <button data-action="weight:${field}:1" type="button">+</button>
          ${tech ? `<button data-action="research-clear:${field}" type="button">Clear</button>` : ""}
          ${choices}
        </div>
      </article>`
  }).join("")
  return `
    <div class="kicker">Research</div>
    <h2>${esc(state.race.name)} laboratories</h2>
    <p>Eight fields. Colony research points arrive on the universe clock while you are at the helm and while you are away. This starter still pauses when the pause menu is open.</p>
    <div class="chart-grid">${rows}</div>
    <button data-action="desk:close" type="button">Close</button>`
}

function colonyName(state: UniverseState, colony: { systemId: string; bodyId: string }): string {
  for (const system of state.catalog) {
    if (system.id !== colony.systemId) continue
    const body = system.bodies.find((entry) => entry.id === colony.bodyId)
    if (body) return body.name
  }
  return colony.bodyId
}

function colonyPage(state: UniverseState): string {
  const player = state.empires.find((empire) => empire.isPlayer)
  const colony = activeColony(state)
  if (!colony) return `<h2>No colony</h2><button data-action="desk:close" type="button">Close</button>`
  const alloc = normalizeAllocation(colony.allocation)
  const rate = colonyIndustryPerSecond(state, colony)
  const queue = colony.queue
    .map((job) => {
      const need = Math.max(0, job.cost - job.spent - colony.stockpile.industry)
      const eta = need <= 0 ? "this clock" : rate > 0 ? formatElapsed(need / rate) : "no output"
      const label = job.kind === "garrison" ? "Garrison" : job.kind === "building" ? (buildingById(job.targetId)?.name ?? job.targetId) : job.targetId === state.fitting.id ? state.fitting.name : job.targetId
      return `<li>${esc(job.kind)} ${esc(label)} · ${job.spent.toFixed(0)}/${job.cost} · ETA ${esc(eta)}</li>`
    })
    .join("")
  const buildings = BUILDINGS.filter((building) => known(state, building.techId))
    .filter((building) => (colony.buildings.find((owned) => owned.id === building.id)?.count ?? 0) < building.limit)
    .map((building) => `<button data-action="queue-building:${building.id}" type="button" ${colony.stockpile.industry >= building.cost ? "" : "disabled"}>${esc(building.name)} ${building.cost}</button>`)
    .join("")
  const ship = deriveDesign(state.fitting, state.research.known)
  const bases = colony.buildings.find((entry) => entry.id === "missile-base")?.count ?? 0
  const garrison = state.catalog.find((system) => system.id === colony.systemId)?.bodies.find((body) => body.id === colony.bodyId)?.colony?.garrison ?? 0
  const armed = bases > 0 ? "armed" : garrison > 0 ? "garrison" : "not armed"
  const choices = (player?.colonies.length ?? 0) > 1
    ? player!.colonies.map((entry) => `<button data-action="colony-select:${entry.bodyId}" type="button" class="${entry.id === colony.id ? "is-on" : ""}">${esc(colonyName(state, entry))}</button>`).join("")
    : ""
  return `
    <div class="kicker">Colony</div>
    <h2>${esc(colonyName(state, colony))}</h2>
    ${choices ? `<div class="actions">${choices}</div>` : ""}
    <p>Pop ${colony.population.toFixed(1)} / ${colony.maxPopulation.toFixed(1)}. Food ${colony.stockpile.food.toFixed(1)}. Industry ${colony.stockpile.industry.toFixed(1)}. Research ${colony.stockpile.research.toFixed(1)}. Pollution ${colony.pollution.toFixed(1)}. Morale ${colony.morale.toFixed(2)}.</p>
    <p>Battery ${armed}.</p>
    <p>Jobs finish from the industry stockpile on that same clock, including while you are away from the helm. The pause menu still holds this starter.</p>
    <p>Allocation food ${Math.round(alloc.food * 100)}% · industry ${Math.round(alloc.industry * 100)}% · research ${Math.round(alloc.research * 100)}%.</p>
    <div class="actions">
      <button data-action="alloc:food:1" type="button">Food +</button>
      <button data-action="alloc:food:-1" type="button">Food −</button>
      <button data-action="alloc:industry:1" type="button">Industry +</button>
      <button data-action="alloc:industry:-1" type="button">Industry −</button>
      <button data-action="alloc:research:1" type="button">Research +</button>
      <button data-action="alloc:research:-1" type="button">Research −</button>
    </div>
    <div class="section-label">Queue</div>
    <ul>${queue || "<li>Yard is clear.</li>"}</ul>
    ${state.tutorialDone && colony.queue.length > 0 ? `<div class="actions"><button data-action="queue-cancel" type="button">Cancel job</button></div>` : ""}
    <div class="actions">
      ${buildings}
      <button data-action="queue-ship" type="button" ${ship.valid && colony.stockpile.industry >= ship.cost ? "" : "disabled"}>Lay ${esc(state.fitting.name)} (${Math.round(ship.cost)})</button>
    </div>
    <button data-action="desk:close" type="button">Close</button>`
}

function mapPage(state: UniverseState): string {
  const ship = playerShip(state)
  const bodies = state.bodies
    .map((body) => {
      const at = bodyPosition(body, state.universeSeconds)
      const gap = distance(ship.x, ship.z, at.x, at.z)
      const on = state.selectedId === body.id ? "is-on" : ""
      return `<li><button data-action="overview-body:${body.id}" type="button" class="${on}">${esc(body.name)} · ${BODY_LABEL[body.kind]} · ${gap.toFixed(0)}</button></li>`
    })
    .join("")
  const open = helmUnsettledSites(state)
    .map((site) => {
      const on = state.selectedId === site.id ? "is-on" : ""
      return `<li><button data-action="overview-site:${site.id}" type="button" class="${on}">${esc(site.name)} · ${esc(site.kind)} · ${site.distance.toFixed(0)}</button></li>`
    })
    .join("")
  const playerFleets = state.empires.find((empire) => empire.isPlayer)?.fleets ?? []
  const lanes = gatesFor(state)
    .map((gate) => {
      const send = state.tutorialDone && playerFleets.length > 0 ? ` <button data-action="fleet-lane:${gate.id}" type="button">Send fleet</button>` : ""
      return `<li>Lane to ${esc(gate.name)} · lane · ${distance(ship.x, ship.z, gate.x, gate.z).toFixed(0)}${send}</li>`
    })
    .join("")
  const ships = state.ships
    .map((other) => `<li>${esc(other.name)} · ${other.hull} · ${distance(ship.x, ship.z, other.x, other.z).toFixed(0)}</li>`)
    .join("")
  const fleets = state.empires
    .flatMap((empire) => empire.fleets.map((fleet) => ({ empire, fleet })))
    .map(({ empire, fleet }) => {
      const where = state.catalog.find((system) => system.id === fleet.systemId)?.name ?? fleet.systemId
      const toward = fleet.targetSystemId ? state.catalog.find((system) => system.id === fleet.targetSystemId)?.name ?? fleet.targetSystemId : null
      const order = toward ? `${fleet.order} → ${toward}` : fleet.order
      const here = fleet.systemId === state.currentSystemId ? " · in system" : ""
      const hulls = fleet.ships.map((group) => `${hullById(group.designId)?.name ?? group.designId} × ${group.count}`).join(", ")
      if (empire.isPlayer) {
        const posture = fleet.posture ?? "hold"
        const label = posture === "home" ? "stay home" : posture
        const commands = (["hold", "follow", "home"] as const)
          .map((id) => {
            const on = posture === id && (id !== "hold" || fleet.systemId === state.currentSystemId)
            return `<button data-action="fleet-order:${fleet.id}:${id}" type="button" class="${on ? "is-on" : ""}">${id === "home" ? "Stay home" : id === "follow" ? "Follow" : "Hold"}</button>`
          })
          .join("")
        return `<li>${esc(hulls || state.fitting.name)} · ${esc(empire.name)} · ${esc(where)}${here} · ${esc(label)} <span class="actions">${commands}</span></li>`
      }
      const stance = relationBetween(state.relations, "player", empire.id)?.stance ?? "peace"
      return `<li>${esc(hulls || `${empire.name} Squadron`)} · ${esc(empire.name)} · ${stance} · ${esc(where)}${here} · ${esc(order)}</li>`
    })
    .join("")
  const batteries = state.empires
    .filter((empire) => !empire.isPlayer)
    .flatMap((empire) =>
      empire.colonies
        .filter((colony) => (colony.buildings.find((building) => building.id === "missile-base")?.count ?? 0) > 0)
        .map((colony) => {
          const where = state.catalog.find((system) => system.id === colony.systemId)?.name ?? colony.systemId
          return `<li>${esc(empire.name)} battery · ${esc(empire.name)} · ${esc(where)}</li>`
        })
    )
    .join("")
  return `
    <div class="kicker">Overview</div>
    <h2>${esc(state.systemName)}</h2>
    <p>Press M for the chart. Bodies, lanes, and ships are nearby. Laid hulls and foreign squadrons are fleets, on the same clock as research.</p>
    <div class="section-label">Bodies</div>
    <ul>${bodies}</ul>
    <div class="section-label">Open sites</div>
    <p class="note">${esc(helmOpenSiteLine(state))}</p>
    <ul>${open || "<li>No open sites</li>"}</ul>
    <div class="section-label">Colonies</div>
    <ul>${colonyOwners(state)}</ul>
    <div class="section-label">Lanes</div>
    <ul>${lanes}</ul>
    <div class="section-label">Ships</div>
    <ul>${ships}</ul>
    <div class="section-label">Fleets</div>
    <ul>${fleets}${batteries}${(fleets || batteries) ? "" : "<li>No fleets</li>"}</ul>
    <button data-action="desk:close" type="button">Close</button>`
}

function colonyOwners(state: UniverseState): string {
  const lines = state.empires.flatMap((empire) => empire.colonies.map((colony) => `<li>${esc(colonyName(state, colony))} · ${esc(empire.name)}</li>`))
  return lines.join("") || "<li>No colonies</li>"
}

/** Field and project still on the empire record. Empty when nothing is selected. */
function trainingMark(research: ResearchState): string {
  const id = Object.values(research.selected).find((techId) => techId && !research.known.includes(techId))
  if (!id) return ""
  const tech = techById(id)
  if (!tech) return ""
  const spent = research.progress[tech.id]
  const percent = typeof spent === "number" && tech.cost > 0 ? ` ${Math.min(100, Math.round((spent / tech.cost) * 100))}%` : ""
  return ` · ${esc(tech.field)} · ${esc(tech.name)}${percent}`
}

function choiceRow(state: UniverseState, colony: ColonyEconomy): string {
  const choice: ColonyChoice = colonyChoice(state, colony)
  if (choice.kind === "system") {
    const lane = choice.jump ? ` <button data-action="standings-lane:${colony.id}" type="button">Take the lane</button>` : ""
    return `<li>${esc(choice.name)} · ${esc(choice.system)}${lane}</li>`
  }
  const detail = `${choice.name} · ${choice.system} · habitat ${choice.habitat} · ${choice.battery}`
  if (choice.kind === "queue") return `<li>${esc(detail)} <button data-action="standings-queue:${colony.id}" type="button">Queue</button></li>`
  if (choice.kind === "attack") {
    const bombard = choice.bombard ? `<button data-action="standings-bombard:${colony.id}" type="button">Bombard</button>` : ""
    const yard = choice.setDown ? `<button data-action="standings-yard:${colony.id}" type="button">Set down</button>` : ""
    return `<li>${esc(detail)} ${bombard}${yard}</li>`
  }
  return `<li>${esc(detail)} · ${esc(choice.owner)}</li>`
}

function colonyRows(state: UniverseState, empireId: string): string {
  const rows: string[] = []
  for (const empire of state.empires) {
    for (const colony of empire.colonies) {
      if (colony.ownerId !== empireId) continue
      rows.push(choiceRow(state, colony))
    }
  }
  return rows.join("") || "<li>No colonies</li>"
}

function standingsPage(state: UniverseState, picked: string | null): string {
  const player = state.empires.find((empire) => empire.isPlayer)
  const yours = player?.colonies.map((colony) => colonyName(state, colony)).join(", ") || "none"
  const rows = state.empires
    .filter((empire) => !empire.isPlayer)
    .map((empire) => {
      const standing = relationBetween(state.relations, "player", empire.id)
      const score = standing ? Math.round(standing.score) : 0
      const stance = standing?.stance ?? "peace"
      const held = empire.colonies.map((colony) => colonyName(state, colony)).join(", ")
      const studied = empire.research.known.map((id) => techById(id)?.name ?? id).join(", ")
      const choices = (["peace", "truce", "trade", "alliance", "war"] as const)
        .map((next) => `<button data-action="stance:${empire.id}:${next}" type="button" class="${stance === next ? "is-on" : ""}">${next}</button>`)
        .join("")
      const chosen = picked === empire.id
      const holdings = chosen ? `<ul>${colonyRows(state, empire.id)}</ul>` : ""
      return `<article class="swatch"><h3><button data-action="standings-pick:${empire.id}" type="button" class="${chosen ? "is-on" : ""}">${esc(empire.name)}</button></h3><p>${esc(empire.personality)} · ${stance} · ${score}${held ? ` · holds ${esc(held)}` : ""}${studied ? ` · knows ${esc(studied)}` : ""}${trainingMark(empire.research)}</p>${holdings}<div class="actions">${choices}</div></article>`
    })
    .join("")
  return `
    <div class="kicker">Standings</div>
    <h2>Other empires</h2>
    <p>You hold ${esc(yours)}. Stance and score come from the diplomacy rules. A choice here is an order, not a wish.</p>
    <ul>${player ? colonyRows(state, player.id) : ""}</ul>
    <div class="chart-grid">${rows}</div>
    <button data-action="desk:close" type="button">Close</button>`
}
