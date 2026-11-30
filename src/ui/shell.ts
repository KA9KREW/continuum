import {
  BODY_BLURB,
  BODY_KINDS,
  BODY_LABEL,
  STAR_BLURB,
  STAR_CLASSES,
  STAR_LABEL,
  habitabilityBand,
  isColonySite,
  mineralBand,
  siteLine
} from "../sim/catalog"
import { canBombard } from "../sim/combat/encounter"
import { GARRISON_COST } from "../sim/colony/garrison"
import { hullById } from "../sim/content/hulls"
import { COLONY_COST, SCOUT_COST, YARD_PADDING, findBody, formatClock, gatesFor, homeBody, inRange, playerShip } from "../sim/space"
import { ATTRIBUTE_KEYS, PRESET_RACES, RACE_BUDGET, SPECIALS, compileRace, raceCost } from "../sim/content/races"
import type { RaceDraft } from "../sim/content/races"
import type { Standing, UniverseState } from "../sim/types"
import type { ShipDesignDraft } from "../sim/domain"
import type { BriefingView } from "../tutorial/briefing"
import { PLANET_COLOR, STAR_COLOR } from "../render/placeholders"
import { awayBrief, formatElapsed } from "../sim/away"
import { chartColonyRows, chartOpenSites, chartUnsettledSites, unsettledChoice } from "../sim/chart"
import { raidLine } from "../sim/raid"
import { deskHtml, type DeskTab } from "./desk"

export class Shell {
  private screen = ""

  constructor(
    private readonly root: HTMLElement,
    private readonly onAction: (action: string) => void
  ) {
    this.root.addEventListener("click", (event) => {
      const target = event.target
      if (!(target instanceof Element)) return
      const button = target.closest("button[data-action]")
      if (!(button instanceof HTMLButtonElement)) return
      const action = button.dataset.action ?? ""
      if (action === "boot-archive") {
        this.root.querySelector<HTMLInputElement>("#archive-file")?.click()
        return
      }
      this.onAction(action)
    })
    this.root.addEventListener("change", (event) => {
      const target = event.target
      if (!(target instanceof HTMLInputElement) || target.id !== "archive-file") return
      const file = target.files?.[0]
      target.value = ""
      if (!file) return
      void file.text().then((text) => this.onAction(`archive:${text}`))
    })
    this.root.addEventListener("input", (event) => {
      const target = event.target
      if (!(target instanceof HTMLInputElement)) return
      if (target.id === "commander") this.onAction(`name:${target.value}`)
      if (target.id === "seed") this.onAction(`seed:${target.value}`)
    })
  }

  showMenu(name: string, seed: string, canContinue: boolean, confirming: boolean, raceId = "human", custom: RaceDraft = defaultCustom(), useCustom = false): void {
    this.screen = "menu"
    const compiled = compileRace(custom)
    const customCost = raceCost(custom)
    const presets = PRESET_RACES.map(
      (race) => `<button data-action="race:${race.id}" type="button" class="${!useCustom && raceId === race.id ? "is-on" : ""}">${escapeAttr(race.name)} · ${race.cost}</button>`
    ).join("")
    const attributes = ATTRIBUTE_KEYS.map((key) => {
      const level = custom.attributes[key] ?? 0
      return `<span>${key} ${level} <button data-action="attr:${key}:-1" type="button">−</button><button data-action="attr:${key}:1" type="button">+</button></span>`
    }).join(" ")
    const specials = SPECIALS.map(
      (entry) => `<button data-action="special:${entry.id}" type="button" class="${custom.specials.includes(entry.id) ? "is-on" : ""}">${escapeAttr(entry.name)} ${entry.cost}</button>`
    ).join("")
    this.root.innerHTML = `
      <section class="menu">
        <div class="kicker">One galaxy</div>
        <h1>CONTINUUM</h1>
        <p class="lede">A home system on a shared seed. The clock runs, the colony works, and the sheet of a world is the world.</p>
        <label for="commander">Commander</label>
        <input id="commander" maxlength="24" value="${escapeAttr(name)}" />
        <label for="seed">Galaxy seed</label>
        <input id="seed" maxlength="40" value="${escapeAttr(seed)}" />
        <div class="section-label">Race · budget ${RACE_BUDGET}</div>
        <div class="race-row">${presets}</div>
        <div class="section-label">Point-buy ${customCost}/${RACE_BUDGET}${compiled.ok ? "" : " over"}</div>
        <div class="race-row">${attributes}</div>
        <div class="race-row">${specials}</div>
        <button data-action="use-custom" type="button" class="${useCustom ? "is-on" : ""}" ${compiled.ok ? "" : "disabled"}>Use this custom race</button>
        <div class="stack">
          <button data-action="random-seed" type="button">Roll a seed</button>
          <button data-action="begin-briefing" type="button">Begin with briefing</button>
          <button data-action="begin-free" type="button">Launch without briefing</button>
          <button data-action="continue" type="button" ${canContinue ? "" : "disabled"}>Continue saved expedition</button>
          <button data-action="boot-archive" type="button">Boot archive</button>
          <input id="archive-file" type="file" accept="application/json,.json" hidden />
          <button data-action="chart" type="button">Star chart</button>
        </div>
        <div class="confirm" ${confirming ? "" : "hidden"}>
          <p>An expedition is already saved on this machine. Replacing it cannot be undone.</p>
          <div class="row">
            <button data-action="overwrite-yes" type="button">Replace it</button>
            <button data-action="overwrite-no" type="button">Keep it</button>
          </div>
        </div>
      </section>`
  }

  showChart(state: UniverseState, live = false): void {
    this.screen = "chart"
    const colonies = chartColonyRows(state)
      .map((row) => `<li>${escapeAttr(row)}</li>`)
      .join("")
    const unsettled = chartUnsettledSites(state)
      .map((site) => unsettledRow(state, site, live))
      .join("")
    const stars = STAR_CLASSES.map(
      (id) => `
        <article class="swatch">
          <i style="background:${STAR_COLOR[id]}"></i>
          <h3>${STAR_LABEL[id]}</h3>
          <p>${STAR_BLURB[id]}</p>
        </article>`
    ).join("")
    const worlds = BODY_KINDS.map(
      (id) => `
        <article class="swatch">
          <i style="background:${PLANET_COLOR[id]}"></i>
          <h3>${BODY_LABEL[id]}</h3>
          <p>${BODY_BLURB[id]}</p>
        </article>`
    ).join("")
    this.root.innerHTML = `
      <section class="overlay center panel">
        <div class="kicker">Reference</div>
        <h1 style="font-size:2.6rem">Star chart</h1>
        <p class="note">Placeholder colors. The class of a world is the gameplay; the paint can change.</p>
        <div class="stack">
          <button data-action="back" type="button">Back</button>
        </div>
        <div class="section-label">Stars</div>
        <div class="chart-grid">${stars}</div>
        <div class="section-label">Worlds</div>
        <div class="chart-grid">${worlds}</div>
        <div class="section-label">Colonies</div>
        <ul>${colonies || "<li>No colonies</li>"}</ul>
        <div class="section-label">Unsettled</div>
        <p class="note">${chartOpenSites(state)} colony sites still open</p>
        <ul>${unsettled || "<li>No unsettled worlds</li>"}</ul>
      </section>`
  }

  showAway(state: UniverseState): void {
    this.screen = "away"
    const since = state.awaySince ?? Date.now()
    const brief = awayBrief(state, (Date.now() - since) / 1000)
    this.root.innerHTML = `
      <section class="menu away">
        <div class="kicker">Seat empty</div>
        <h2>${escapeAttr(brief.raceName)}</h2>
        <p class="note">The laboratories and the colony queue keep the universe clock. Leaving the seat is not pause. The pause menu still holds this starter.</p>
        <p class="note">Away <strong id="away-for">${formatElapsed((Date.now() - since) / 1000)}</strong>. Returning applies one catch-up, eight hours at most.</p>
        <p class="note" id="away-raid">${escapeAttr(raidLine(state))}</p>
        <div class="section-label">Research</div>
        <p id="away-research">${escapeAttr(brief.research)}</p>
        <p class="note" id="away-research-eta">ETA ${escapeAttr(brief.researchEta)}</p>
        <div class="section-label">Colony queue</div>
        <p id="away-queue">${escapeAttr(brief.queue)}</p>
        <p class="note" id="away-queue-eta">ETA ${escapeAttr(brief.queueEta)}</p>
        <div class="stack">
          <button data-action="return-seat" type="button">Return to seat</button>
        </div>
      </section>`
  }

  touchAway(state: UniverseState): void {
    const slot = document.getElementById("away-for")
    if (!slot || typeof state.awaySince !== "number") return
    const elapsed = Math.max(0, (Date.now() - state.awaySince) / 1000)
    slot.textContent = elapsed > 8 * 60 * 60 ? `${formatElapsed(8 * 60 * 60)} (catch-up capped)` : formatElapsed(elapsed)
    const brief = awayBrief(state, elapsed)
    const research = document.getElementById("away-research")
    const researchEta = document.getElementById("away-research-eta")
    const queue = document.getElementById("away-queue")
    const queueEta = document.getElementById("away-queue-eta")
    if (research) research.textContent = brief.research
    if (researchEta) researchEta.textContent = `ETA ${brief.researchEta}`
    if (queue) queue.textContent = brief.queue
    if (queueEta) queueEta.textContent = `ETA ${brief.queueEta}`
    const raid = document.getElementById("away-raid")
    if (raid) raid.textContent = raidLine(state)
  }

  showPause(state: UniverseState | null): void {
    this.screen = "pause"
    const held = state?.tutorialDone
      ? `<p id="pause-clock">${formatClock(state.universeSeconds)}</p><p class="note">Flight is held, the clock is not.</p>`
      : `<p class="note">This starter pauses while this menu is open, including research and colony jobs. A live universe will not. Leaving without pausing lets the colony clock keep running.</p>`
    this.root.innerHTML = `
      <section class="menu pause">
        <div class="kicker">Paused</div>
        <h2>Hold position</h2>
        ${held}
        <div class="stack">
          <button data-action="resume" type="button">Resume</button>
          <button data-action="replay" type="button">Replay briefing</button>
          <button data-action="chart" type="button">Star chart</button>
          <button data-action="write-archive" type="button">Write archive</button>
          <button data-action="quit" type="button">Save and return to menu</button>
        </div>
      </section>`
  }

  touchPause(state: UniverseState): void {
    const clock = document.getElementById("pause-clock")
    if (clock) clock.textContent = formatClock(state.universeSeconds)
  }

  showPlay(): void {
    this.screen = "playing"
    this.root.innerHTML = `
      <div id="hud">
        <div class="topbar">
          <span id="where"></span>
          <span id="clock"></span>
        </div>
        <nav class="ledger">
          <button data-action="desk:race" type="button">Race</button>
          <button data-action="desk:fit" type="button">Fit</button>
          <button data-action="desk:research" type="button">Research</button>
          <button data-action="desk:colony" type="button">Colony</button>
          <button data-action="desk:map" type="button">Map</button>
          <button data-action="desk:standings" type="button">Standings</button>
          <button data-action="leave-seat" type="button">Away</button>
        </nav>
        <section id="desk" class="desk" hidden></section>
        <section class="card left" id="target">
          <h2 id="target-name"></h2>
          <div class="kind" id="target-kind"></div>
          <p class="facts" id="target-facts"></p>
          <div class="actions">
            <button data-action="survey" id="survey-btn" type="button">Survey</button>
            <button data-action="bombard" id="bombard-btn" type="button" hidden>Bombard</button>
            <button data-action="colonize" id="colonize-btn" type="button" hidden>Found colony</button>
            <button data-action="jump" id="jump-btn" type="button" hidden>Take the lane</button>
          </div>
        </section>
        <section class="card right" id="colony">
          <h2 id="colony-name"></h2>
          <div class="kind" id="colony-kind">Colony</div>
          <p class="facts" id="colony-facts"></p>
          <div class="meter" id="build-meter" hidden><span id="build-fill"></span></div>
          <div class="actions">
            <button data-action="queue" id="queue-btn" type="button">Lay down scout</button>
            <button data-action="train-garrison" id="train-btn" type="button" hidden>Train garrison (20)</button>
            <button data-action="yard" id="yard-btn" type="button">Set down</button>
            <button data-action="order-hold" type="button">Hold</button>
            <button data-action="order-patrol" type="button">Patrol</button>
            <button data-action="order-mine" type="button">Mine</button>
          </div>
        </section>
        <section class="briefing" id="briefing" hidden>
          <div class="progress" id="briefing-progress"></div>
          <h2 id="briefing-title"></h2>
          <p id="briefing-body"></p>
          <p class="objective" id="briefing-objective"></p>
          <div class="actions">
            <button data-action="next" id="next-btn" type="button">Continue</button>
            <button data-action="skip" type="button">Skip briefing</button>
          </div>
        </section>
        <div class="logline" id="log"></div>
        <div class="hint">W S thrust · A D turn · Space fire · M chart · F survey · N colonize · J lane · G yard · C scout · 1 2 3 orders · Esc pause · Away leaves the seat</div>
      </div>`
  }

  updatePlay(state: UniverseState, briefing: BriefingView | null, desk: { tab: DeskTab | null; draft: ShipDesignDraft; picked?: string | null } | null = null): void {
    if (this.screen !== "playing") return
    const where = document.getElementById("where")
    const clock = document.getElementById("clock")
    if (!where || !clock) return
    const ship = playerShip(state)
    const hullName = state.tutorialDone ? hullById(state.fitting.hullId)?.name : null
    const hull = hullName ? `${hullName} ${Math.ceil(ship.hp)}/${ship.hpMax}` : `hull ${Math.ceil(ship.hp)}/${ship.hpMax}`
    where.textContent = `${state.systemName} · ${state.race.name} · ${ship.name} · ${hull} · ${Math.round(ship.speed)} u/s · seed ${state.seed}`
    where.dataset.view = state.view
    clock.textContent = formatClock(state.universeSeconds)

    this.fillTarget(state)
    this.fillColony(state, ship.standing)
    this.fillBriefing(desk?.tab ? null : briefing)
    this.fillDesk(state, desk)
    for (const tab of ["race", "fit", "research", "colony", "map", "standings"] as const) {
      const button = this.root.querySelector(`button[data-action="desk:${tab}"]`)
      if (button instanceof HTMLButtonElement) button.classList.toggle("is-on", desk?.tab === tab)
    }
    const log = document.getElementById("log")
    if (log) log.textContent = state.log[0] ?? ""
  }

  private fillTarget(state: UniverseState): void {
    const card = document.getElementById("target")
    const survey = document.getElementById("survey-btn")
    if (!(card instanceof HTMLElement) || !(survey instanceof HTMLButtonElement)) return
    const colonize = document.getElementById("colonize-btn")
    const jump = document.getElementById("jump-btn")
    const bombard = document.getElementById("bombard-btn")
    if (colonize instanceof HTMLButtonElement) colonize.hidden = true
    if (jump instanceof HTMLButtonElement) jump.hidden = true
    if (bombard instanceof HTMLButtonElement) bombard.hidden = true
    if (state.selectedId === "star") {
      card.hidden = false
      survey.hidden = true
      setText("target-name", state.star.name)
      setText("target-kind", STAR_LABEL[state.star.starClass])
      setText("target-facts", STAR_BLURB[state.star.starClass])
      return
    }
    if (state.selectedId?.startsWith("gate:")) {
      const gate = gatesFor(state).find((entry) => `gate:${entry.id}` === state.selectedId)
      card.hidden = false
      survey.hidden = true
      setText("target-name", gate ? `Lane to ${gate.name}` : "Lane")
      setText("target-kind", "Rim lane")
      setText("target-facts", "A lane to another star in this seed. Close in and take it. The briefing keeps you in the home system until it is finished.")
      if (jump instanceof HTMLButtonElement) jump.hidden = false
      return
    }
    const body = findBody(state, state.selectedId)
    if (!body) {
      card.hidden = true
      return
    }
    card.hidden = false
    if (bombard instanceof HTMLButtonElement) bombard.hidden = !canBombard(state)
    setText("target-name", body.name)
    setText("target-kind", BODY_LABEL[body.kind])
    if (!body.surveyed) {
      setText("target-facts", `Orbit ${body.orbitAu.toFixed(2)} AU. No survey yet. Close in and file one.`)
      survey.hidden = false
    } else {
      survey.hidden = true
      setText(
        "target-facts",
        `Orbit ${body.orbitAu.toFixed(2)} AU. Habitability ${body.habitability} (${habitabilityBand(body.habitability)}). Minerals ${body.minerals} (${mineralBand(body.minerals)}). ${siteLine(body.kind)}`
      )
      const held = state.empires.some((empire) => empire.colonies.some((colony) => colony.systemId === state.currentSystemId && colony.bodyId === body.id))
      if (colonize instanceof HTMLButtonElement && isColonySite(body.kind) && !body.colony && !held) {
        colonize.hidden = false
        colonize.textContent = `Found colony (${COLONY_COST})`
      }
    }
  }

  private fillColony(state: UniverseState, standing: Standing): void {
    const card = document.getElementById("colony")
    if (!(card instanceof HTMLElement)) return
    const home = homeBody(state)
    const selected = findBody(state, state.selectedId)
    const held = selected ? state.empires.some((empire) => empire.colonies.some((colony) => colony.systemId === state.currentSystemId && colony.bodyId === selected.id)) : false
    const colonyBody = selected?.colony ? selected : held && selected ? selected : state.bodies.some((body) => body.id === home.id) && (state.view === "yard" || state.selectedId === home.id) ? home : null
    card.hidden = !colonyBody || (!colonyBody.colony && !held)
    const train = document.getElementById("train-btn")
    const owned = colonyBody ? state.empires.find((empire) => empire.isPlayer)?.colonies.find((colony) => colony.systemId === state.currentSystemId && colony.bodyId === colonyBody.id) : undefined
    if (train instanceof HTMLButtonElement) {
      train.hidden = !state.tutorialDone || !owned || !colonyBody?.colony
      train.disabled = !owned || owned.stockpile.industry < GARRISON_COST
      train.textContent = `Train garrison (${GARRISON_COST})`
    }
    if (!colonyBody) return
    if (!colonyBody.colony) {
      setText("colony-name", colonyBody.name)
      setText("colony-facts", "Occupied colony. Set down in yard range to take the pad.")
      const queue = document.getElementById("queue-btn")
      if (queue instanceof HTMLButtonElement) queue.hidden = true
      const meter = document.getElementById("build-meter")
      if (meter instanceof HTMLElement) meter.hidden = true
      const yard = document.getElementById("yard-btn")
      if (yard instanceof HTMLButtonElement) {
        yard.hidden = !inRange(state, colonyBody, YARD_PADDING)
        yard.textContent = "Set down"
        yard.disabled = false
      }
      return
    }
    setText("colony-name", colonyBody.name)
    const build = colonyBody.colony.build
    const scoutOut = state.ships.some((ship) => ship.hull === "scout") || state.catalog.some((system) => system.ships.some((ship) => ship.hull === "scout"))
    setText(
      "colony-facts",
      `Industry ${colonyBody.colony.industry.toFixed(1)} · +${colonyBody.colony.ratePerMinute}/min. Garrison ${colonyBody.colony.garrison}. Habitat ${colonyBody.colony.habitatHp}/${colonyBody.colony.habitatMax}. Standing: ${standing}.`
    )
    const meter = document.getElementById("build-meter")
    const fill = document.getElementById("build-fill")
    if (meter instanceof HTMLElement && fill instanceof HTMLElement) {
      meter.hidden = !build
      if (build) fill.style.width = `${Math.min(100, (build.progress / build.time) * 100)}%`
    }
    const queue = document.getElementById("queue-btn")
    if (queue instanceof HTMLButtonElement) {
      queue.hidden = scoutOut || colonyBody.id !== home.id
      queue.disabled = Boolean(build) || home.colony!.industry < SCOUT_COST
      queue.textContent = build ? "Scout on the ways" : `Lay down scout (${SCOUT_COST})`
    }
    const yard = document.getElementById("yard-btn")
    if (yard instanceof HTMLButtonElement) {
      const near = inRange(state, colonyBody, YARD_PADDING)
      yard.hidden = state.view !== "yard" && !near
      yard.textContent = state.view === "yard" ? "Return to ship" : "Set down"
      yard.disabled = false
    }
    for (const order of ["hold", "patrol", "mine"] as const) {
      const button = this.root.querySelector(`button[data-action="order-${order}"]`)
      if (button instanceof HTMLButtonElement) button.classList.toggle("is-on", standing === order)
    }
  }

  private fillDesk(state: UniverseState, desk: { tab: DeskTab | null; draft: ShipDesignDraft; picked?: string | null } | null): void {
    const node = document.getElementById("desk")
    if (!(node instanceof HTMLElement)) return
    if (!desk?.tab) {
      node.hidden = true
      node.innerHTML = ""
      return
    }
    node.hidden = false
    node.innerHTML = deskHtml(state, desk.tab, desk.draft, desk.picked ?? null)
  }

  private fillBriefing(view: BriefingView | null): void {
    const card = document.getElementById("briefing")
    if (!(card instanceof HTMLElement)) return
    card.hidden = !view
    if (!view) return
    setText("briefing-progress", `${view.index + 1} / ${view.total}`)
    setText("briefing-title", view.title)
    setText("briefing-body", view.body)
    setText("briefing-objective", view.ready ? view.objective : view.objective)
    const next = document.getElementById("next-btn")
    if (next instanceof HTMLButtonElement) next.hidden = !view.ready || view.auto
  }
}

function setText(id: string, text: string): void {
  const node = document.getElementById(id)
  if (node) node.textContent = text
}

function defaultCustom(): RaceDraft {
  return {
    id: "custom",
    name: "Custom",
    blurb: "A people assembled on the point scale.",
    color: "#d7d1c5",
    personality: "honor",
    homeBias: "terran",
    attributes: {},
    specials: []
  }
}

function unsettledRow(state: UniverseState, site: { id: string; name: string; system: string; kind: string }, live: boolean): string {
  const label = `${site.name} · ${site.system} · ${site.kind}`
  if (!live) return `<li>${escapeAttr(label)}</li>`
  const choice = unsettledChoice(state, site.id)
  if (choice && choice !== "system" && choice !== "colonize" && choice !== "far") {
    return `<li>${escapeAttr(label)} <button data-action="unsettled-lane:${site.id}" type="button">Take the lane</button></li>`
  }
  if (choice === "system" || choice === null) return `<li>${escapeAttr(label)}</li>`
  const selected = state.selectedId === site.id ? "is-on" : ""
  const row = `<button data-action="unsettled:${site.id}" type="button" class="${selected}">${escapeAttr(label)}</button>`
  if (choice === "colonize") return `<li>${row} <button data-action="unsettled-found:${site.id}" type="button">Found colony</button></li>`
  return `<li>${row} · out of range</li>`
}

function escapeAttr(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;")
}
