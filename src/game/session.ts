import { bootArchive, parseArchive, takeArchive } from "../sim/archive"
import { arrivedColonyBody, colonyChoice, helmUnsettledSites, selectHelmBody, unsettledChoice } from "../sim/chart"
import { advanceProduction } from "../sim/away"
import { BUILDINGS } from "../sim/content/buildings"
import { POINT_FRIGATE } from "../sim/content/examples"
import { ATTRIBUTE_KEYS, compileRace, raceById } from "../sim/content/races"
import type { RaceDraft } from "../sim/content/races"
import { activeColony } from "../sim/colony/active"
import { cardColony, queueGarrison } from "../sim/colony/garrison"
import { cancelHeadJob, normalizeAllocation } from "../sim/colony/economy"
import { releaseContact } from "../sim/combat/encounter"
import { setStance } from "../sim/diplomacy/relations"
import { orderFleetForStance, orderPlayerFleet, sendPlayerFleet } from "../sim/empire/strategic"
import { TECH_FIELDS, type AttributeKey, type ShipDesignDraft, type Stance } from "../sim/domain"
import { createUniverse } from "../sim/generate"
import { clearProject, selectProject } from "../sim/research/engine"
import { hasSave, loadSave, writeSave } from "../sim/save"
import { commitFitting } from "../sim/ships/commit"
import { deriveDesign } from "../sim/ships/design"
import { homeBody, nearestUnsurveyed } from "../sim/space"
import { tick, tickChart, tickPause } from "../sim/tick"
import type { ColonyState, Intent, UniverseState } from "../sim/types"
import { WorldView } from "../render/world"
import type { DeskTab } from "../ui/desk"
import { Shell } from "../ui/shell"
import { BRIEFING, briefingView } from "../tutorial/briefing"

type Screen = "menu" | "chart" | "playing" | "pause" | "away"

export class Session {
  private readonly world: WorldView
  private readonly shell: Shell
  private screen: Screen = "menu"
  private chartReturn: "menu" | "pause" | "playing" = "menu"
  private state: UniverseState | null = null
  private preview: UniverseState
  private draftName = "Commander"
  private draftSeed = randomSeed()
  private draftRaceId = "human"
  private useCustom = false
  private custom: RaceDraft = customRace()
  private desk: DeskTab | null = null
  private standingsPick: string | null = null
  private laneColonyId: string | null = null
  private fitDraft: ShipDesignDraft = copyDesign(POINT_FRIGATE)
  private confirming = false
  private pendingTutorial = true
  private keys = new Set<string>()
  private pending: Intent = emptyIntent()
  private industryAtStart = 0
  private armed = false
  private seenStep = -1
  private saveAccum = 0
  private last = performance.now()

  constructor(canvas: HTMLCanvasElement, root: HTMLElement) {
    this.world = new WorldView(canvas)
    this.preview = createUniverse(this.draftSeed, this.draftName, false)
    this.shell = new Shell(root, (action) => this.onAction(action))
    window.addEventListener("keydown", (event) => this.onKeyDown(event))
    window.addEventListener("keyup", (event) => this.keys.delete(event.code))
    window.addEventListener("resize", () => this.world.resize())
    window.addEventListener("blur", () => this.keys.clear())
    const pickAt = (event: MouseEvent) => {
      if (this.screen !== "playing" || !this.state || this.state.view === "yard") return
      const id = this.world.pick(event.clientX, event.clientY)
      if (id) this.pending.selectId = id
    }
    canvas.addEventListener("pointerdown", pickAt)
    canvas.addEventListener("click", pickAt)
    this.enterMenu()
  }

  start(): void {
    const frame = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - this.last) / 1000))
      this.last = now
      this.frame(dt)
      requestAnimationFrame(frame)
    }
    requestAnimationFrame(frame)
  }

  private frame(dt: number): void {
    if (this.screen === "playing" && this.state) {
      const beforeSurvey = this.state.lastSurveyedId
      const beforeBuild = homeBody(this.state).colony!.build
      const beforeSystem = this.state.currentSystemId
      if (this.desk === "standings") {
        tickChart(this.state, dt)
        this.pending = emptyIntent()
      } else {
        const intent = this.desk ? emptyIntent() : this.intentFromKeys()
        this.pending = emptyIntent()
        tick(this.state, dt, intent)
        if (intent.jump) this.finishLane(beforeSystem)
        this.noteBriefing(intent, beforeSurvey, beforeBuild)
        this.advanceBriefing()
      }
      this.saveAccum += dt
      if (this.saveAccum > 5) {
        writeSave(this.state)
        this.saveAccum = 0
      }
      const step = BRIEFING[this.state.tutorialStep]
      const waypoint =
        !this.state.tutorialDone && step?.goal === "survey" ? (nearestUnsurveyed(this.state)?.id ?? null) : null
      this.world.sync(this.state, waypoint, false, dt)
      this.shell.updatePlay(this.state, briefingView(this.state, this.industryAtStart, this.armed), { tab: this.desk, draft: this.fitDraft, picked: this.standingsPick })
      return
    }

    if (this.screen === "away" && this.state) {
      this.shell.touchAway(this.state)
      this.world.sync(this.state, null, false, dt)
      return
    }

    if (this.screen === "pause" && this.state) {
      if (this.state.tutorialDone) {
        tickPause(this.state, dt)
        this.shell.touchPause(this.state)
      }
      this.world.sync(this.state, null, false, dt)
      return
    }

    if (this.screen === "menu") {
      this.preview.universeSeconds += dt
      this.world.sync(this.preview, null, true, dt)
      return
    }

    if (this.screen === "chart" && this.state && this.chartReturn !== "menu") tickChart(this.state, dt)

    const shown = this.state ?? this.preview
    this.world.sync(shown, null, this.screen !== "pause", dt)
  }

  private enterMenu(): void {
    this.screen = "menu"
    this.confirming = false
    this.preview = createUniverse(this.draftSeed, this.draftName, false)
    this.world.setUniverse(this.preview)
    this.paintMenu(false)
  }

  private begin(tutorial: boolean): void {
    this.state = createUniverse(this.draftSeed, this.draftName, tutorial, this.chosenRace())
    this.fitDraft = copyDesign(this.state.fitting)
    this.desk = null
    this.standingsPick = null
    this.laneColonyId = null
    this.seenStep = -1
    this.armed = false
    this.saveAccum = 0
    writeSave(this.state)
    this.screen = "playing"
    this.world.setUniverse(this.state)
    this.shell.showPlay()
  }

  private onAction(action: string): void {
    if (action.startsWith("archive:")) {
      this.openArchive(action.slice("archive:".length))
      return
    }
    if (action.startsWith("name:")) {
      this.draftName = action.slice(5)
      return
    }
    if (action.startsWith("seed:")) {
      this.draftSeed = action.slice(5)
      this.refreshPreview()
      return
    }
    if (action.startsWith("race:")) {
      this.draftRaceId = action.slice(5)
      this.useCustom = false
      this.paintMenu()
      return
    }
    if (action.startsWith("attr:") || action.startsWith("special:") || action === "use-custom") {
      this.editCustom(action)
      return
    }
    if (action.startsWith("desk:")) {
      this.openDesk(action.slice(5))
      return
    }
    if (action.startsWith("overview-site:")) {
      this.chooseOpenSite(action)
      return
    }
    if (action.startsWith("overview-body:")) {
      this.chooseHelmBody(action)
      return
    }
    if (action.startsWith("standings-pick:")) {
      if (this.desk !== "standings") return
      const id = action.slice("standings-pick:".length)
      this.standingsPick = this.standingsPick === id ? null : id
      return
    }
    if (action.startsWith("standings-queue:") || action.startsWith("standings-bombard:") || action.startsWith("standings-yard:") || action.startsWith("standings-lane:")) {
      this.chooseColony(action)
      return
    }
    if (action.startsWith("unsettled-lane:")) {
      this.takeUnsettledLane(action)
      return
    }
    if (action.startsWith("unsettled-found:") || action.startsWith("unsettled:")) {
      this.chooseUnsettled(action)
      return
    }
    if (this.state && action.startsWith("fit-")) {
      this.editFit(action)
      return
    }
    if (this.state && (action.startsWith("research:") || action.startsWith("research-clear:") || action.startsWith("weight:") || action.startsWith("alloc:") || action.startsWith("queue-building:") || action.startsWith("queue-cancel") || action.startsWith("stance:") || action.startsWith("fleet-order:") || action.startsWith("fleet-lane:") || action.startsWith("colony-select:"))) {
      this.editEmpire(action)
      return
    }
    switch (action) {
      case "random-seed":
        this.draftSeed = randomSeed()
        this.refreshPreview()
        this.paintMenu()
        break
      case "begin-briefing":
      case "begin-free":
        this.pendingTutorial = action === "begin-briefing"
        if (hasSave()) {
          this.confirming = true
          this.paintMenu(true)
        } else {
          this.begin(this.pendingTutorial)
        }
        break
      case "overwrite-yes":
        this.begin(this.pendingTutorial)
        break
      case "overwrite-no":
        this.confirming = false
        this.paintMenu(false)
        break
      case "continue": {
        const loaded = loadSave()
        if (!loaded) return
        this.settleReturn(loaded)
        this.state = loaded
        this.fitDraft = copyDesign(loaded.fitting)
        this.desk = null
        this.seenStep = -1
        this.saveAccum = 0
        writeSave(this.state)
        this.screen = "playing"
        this.world.setUniverse(this.state)
        this.shell.showPlay()
        break
      }
      case "leave-seat":
        this.leaveSeat()
        break
      case "return-seat":
        this.returnToSeat()
        break
      case "chart":
        this.chartReturn = this.screen === "pause" ? "pause" : this.screen === "playing" ? "playing" : "menu"
        this.screen = "chart"
        this.shell.showChart(this.state ?? this.preview, this.chartReturn !== "menu")
        break
      case "back":
        if (this.chartReturn === "pause") {
          this.screen = "pause"
          this.shell.showPause(this.state)
        } else if (this.chartReturn === "playing" && this.state) {
          this.screen = "playing"
          this.shell.showPlay()
        } else this.enterMenu()
        break
      case "resume":
        if (!this.state) return
        this.screen = "playing"
        this.shell.showPlay()
        break
      case "write-archive":
        this.downloadArchive()
        break
      case "quit":
        if (this.state) writeSave(this.state)
        this.enterMenu()
        break
      case "replay":
        if (!this.state) return
        this.state.tutorialDone = false
        this.state.tutorialStep = 0
        this.seenStep = -1
        this.armed = false
        this.screen = "playing"
        this.shell.showPlay()
        break
      case "survey":
        this.pending.survey = true
        break
      case "bombard":
        this.pending.bombard = true
        break
      case "queue":
        this.pending.queueScout = true
        break
      case "colonize":
        this.pending.colonize = true
        break
      case "jump":
        this.laneColonyId = null
        this.pending.jump = true
        break
      case "yard":
        this.pending.toggleYard = true
        break
      case "order-hold":
        this.pending.standing = "hold"
        break
      case "order-patrol":
        this.pending.standing = "patrol"
        break
      case "order-mine":
        this.pending.standing = "mine"
        break
      case "next":
        this.advanceBriefing(true)
        break
      case "skip":
        if (!this.state) return
        this.state.tutorialDone = true
        break
      case "queue-ship":
        this.queueShip()
        break
      case "train-garrison":
        this.trainGarrison()
        break
      default:
        break
    }
  }

  private downloadArchive(): void {
    if (!this.state) return
    const archive = takeArchive(this.state)
    const blob = new Blob([JSON.stringify(archive)], { type: "application/json" })
    const url = URL.createObjectURL(blob)
    const link = document.createElement("a")
    link.href = url
    link.download = `${archive.seed}-archive.json`
    link.click()
    URL.revokeObjectURL(url)
  }

  private openArchive(raw: string): void {
    const archive = parseArchive(raw)
    if (!archive) return
    const state = bootArchive(archive)
    this.state = state
    this.fitDraft = copyDesign(state.fitting)
    this.desk = null
    this.seenStep = -1
    this.armed = false
    this.saveAccum = 0
    this.screen = "playing"
    this.world.setUniverse(state)
    this.shell.showPlay()
  }

  private settleReturn(state: UniverseState): void {
    if (typeof state.awaySince !== "number") return
    advanceProduction(state, (Date.now() - state.awaySince) / 1000)
    state.awaySince = null
  }

  private leaveSeat(): void {
    if (!this.state || this.screen !== "playing") return
    this.desk = null
    this.standingsPick = null
    this.laneColonyId = null
    this.state.awaySince = Date.now()
    writeSave(this.state)
    this.screen = "away"
    this.shell.showAway(this.state)
  }

  private returnToSeat(): void {
    if (!this.state || this.screen !== "away") return
    this.settleReturn(this.state)
    writeSave(this.state)
    this.last = performance.now()
    this.screen = "playing"
    this.world.setUniverse(this.state)
    this.shell.showPlay()
  }

  private paintMenu(confirming = this.confirming): void {
    this.confirming = confirming
    this.shell.showMenu(this.draftName, this.draftSeed, hasSave(), confirming, this.draftRaceId, this.custom, this.useCustom)
  }

  private chosenRace() {
    if (this.useCustom) {
      const compiled = compileRace(this.custom)
      if (compiled.ok) return compiled.race
    }
    return raceById(this.draftRaceId) ?? raceById("human")!
  }

  private editCustom(action: string): void {
    if (action === "use-custom") {
      this.useCustom = compileRace(this.custom).ok
      this.paintMenu()
      return
    }
    if (action.startsWith("attr:")) {
      const [, key, dir] = action.split(":")
      if (!key || !ATTRIBUTE_KEYS.includes(key as AttributeKey)) return
      const attribute = key as AttributeKey
      const next = (this.custom.attributes[attribute] ?? 0) + (dir === "1" ? 1 : -1)
      if (![-2, -1, 0, 1, 2, 3].includes(next)) return
      this.custom = { ...this.custom, attributes: { ...this.custom.attributes, [attribute]: next } }
      this.useCustom = false
      this.paintMenu()
      return
    }
    const id = action.slice("special:".length) as RaceDraft["specials"][number]
    const has = this.custom.specials.includes(id)
    this.custom = { ...this.custom, specials: has ? this.custom.specials.filter((entry) => entry !== id) : [...this.custom.specials, id] }
    this.useCustom = false
    this.paintMenu()
  }

  private chooseHelmBody(action: string): void {
    const state = this.state
    if (!state || this.desk !== "map") return
    const id = action.slice("overview-body:".length)
    if (!selectHelmBody(state, id)) return
    this.desk = null
  }

  private chooseOpenSite(action: string): void {
    const state = this.state
    if (!state || this.desk !== "map") return
    const id = action.slice("overview-site:".length)
    if (!helmUnsettledSites(state).some((site) => site.id === id)) return
    state.selectedId = id
    this.desk = null
  }

  private takeUnsettledLane(action: string): void {
    const state = this.state
    if (!state || this.screen !== "chart" || this.chartReturn === "menu") return
    const id = action.slice(action.indexOf(":") + 1)
    const choice = unsettledChoice(state, id)
    if (!choice || choice === "colonize" || choice === "far" || choice === "system") return
    state.selectedId = `gate:${choice}`
    this.laneColonyId = id
    this.pending.jump = true
    this.screen = "playing"
    this.shell.showPlay()
  }

  private chooseUnsettled(action: string): void {
    const state = this.state
    if (!state || this.screen !== "chart" || this.chartReturn === "menu") return
    const id = action.slice(action.indexOf(":") + 1)
    const choice = unsettledChoice(state, id)
    if (choice !== "colonize" && choice !== "far") return
    state.selectedId = id
    if (!action.startsWith("unsettled-found:")) {
      this.shell.showChart(state, true)
      return
    }
    if (choice !== "colonize") return
    this.pending.colonize = true
    this.screen = "playing"
    this.shell.showPlay()
  }

  private chooseColony(action: string): void {
    const state = this.state
    if (!state || this.desk !== "standings") return
    const id = action.slice(action.indexOf(":") + 1)
    const colony = state.empires.flatMap((empire) => empire.colonies).find((entry) => entry.id === id)
    if (!colony) return
    const choice = colonyChoice(state, colony)
    if (action.startsWith("standings-queue:")) {
      if (choice.kind !== "queue") return
      const player = state.empires.find((empire) => empire.isPlayer)
      const held = player?.colonies.find((entry) => entry.id === colony.id)
      if (!held) return
      state.selectedId = held.bodyId
      this.standingsPick = null
      this.desk = "colony"
      return
    }
    if (action.startsWith("standings-lane:")) {
      if (choice.kind !== "system" || !choice.jump) return
      state.selectedId = `gate:${choice.jump}`
      this.laneColonyId = colony.id
      this.standingsPick = null
      this.desk = null
      this.pending.jump = true
      return
    }
    if (choice.kind !== "attack") return
    state.selectedId = colony.bodyId
    this.standingsPick = null
    this.desk = null
    if (action.startsWith("standings-bombard:") && choice.bombard) this.pending.bombard = true
    else if (action.startsWith("standings-yard:") && choice.setDown) this.pending.toggleYard = true
  }

  private finishLane(beforeSystem: string): void {
    const colonyId = this.laneColonyId
    this.laneColonyId = null
    const state = this.state
    if (!state || !colonyId || state.currentSystemId === beforeSystem) return
    const bodyId = arrivedColonyBody(state, colonyId)
    if (bodyId) state.selectedId = bodyId
  }

  private openDesk(tab: string): void {
    if (!this.state || this.screen !== "playing") return
    if (tab === "close" || this.desk === tab) {
      this.desk = null
      this.standingsPick = null
      return
    }
    if (tab === "race" || tab === "fit" || tab === "research" || tab === "colony" || tab === "map" || tab === "standings") {
      if (tab === "fit") this.fitDraft = copyDesign(this.state.fitting)
      this.standingsPick = null
      this.desk = tab
    }
  }

  private editFit(action: string): void {
    if (action === "fit-commit") {
      if (this.state && commitFitting(this.state, this.fitDraft)) this.fitDraft = copyDesign(this.state.fitting)
      return
    }
    if (action.startsWith("fit-hull:")) {
      this.fitDraft = { ...this.fitDraft, hullId: action.slice("fit-hull:".length) }
      return
    }
    if (action.startsWith("fit-add:")) {
      const componentId = action.slice("fit-add:".length)
      this.fitDraft = { ...this.fitDraft, parts: [...this.fitDraft.parts, { slot: `p${this.fitDraft.parts.length}-${componentId}`, componentId }] }
      return
    }
    if (action.startsWith("fit-drop:")) {
      const slot = action.slice("fit-drop:".length)
      this.fitDraft = { ...this.fitDraft, parts: this.fitDraft.parts.filter((part) => part.slot !== slot) }
    }
  }

  private editEmpire(action: string): void {
    const state = this.state
    if (!state) return
    const empire = state.empires.find((entry) => entry.isPlayer)
    if (action.startsWith("research-clear:")) {
      const field = action.slice("research-clear:".length)
      if (!TECH_FIELDS.includes(field as (typeof TECH_FIELDS)[number])) return
      state.research = clearProject(state.research, field as (typeof TECH_FIELDS)[number])
      if (empire) empire.research = state.research
      return
    }
    if (action.startsWith("research:")) {
      state.research = selectProject(state.research, action.slice("research:".length), state.race)
      if (empire) empire.research = state.research
      return
    }
    if (action.startsWith("weight:")) {
      const [, field, dir] = action.split(":")
      if (!field || !TECH_FIELDS.includes(field as (typeof TECH_FIELDS)[number])) return
      const key = field as (typeof TECH_FIELDS)[number]
      const weights = { ...state.research.weights }
      weights[key] = Math.max(0, (weights[key] ?? 0) + (dir === "1" ? 0.05 : -0.05))
      const sum = TECH_FIELDS.reduce((total, entry) => total + (weights[entry] ?? 0), 0) || 1
      for (const entry of TECH_FIELDS) weights[entry] = (weights[entry] ?? 0) / sum
      state.research = {
        known: [...state.research.known],
        progress: { ...state.research.progress },
        selected: { ...state.research.selected },
        weights,
        ...(state.research.idle ? { idle: true } : {})
      }
      if (empire) empire.research = state.research
      return
    }
    if (action.startsWith("colony-select:")) {
      const bodyId = action.slice("colony-select:".length)
      if (empire?.colonies.some((entry) => entry.bodyId === bodyId)) state.selectedId = bodyId
      return
    }
    const home = empire?.colonies[0]
    const colony = activeColony(state)
    if (!colony || !home) return
    if (action.startsWith("fleet-order:")) {
      const [, fleetId, posture] = action.split(":")
      if (!fleetId || (posture !== "hold" && posture !== "follow" && posture !== "home")) return
      const fleet = empire?.fleets.find((entry) => entry.id === fleetId)
      if (!fleet) return
      orderPlayerFleet(fleet, posture, state.currentSystemId, home.systemId)
      return
    }
    if (action.startsWith("fleet-lane:")) {
      if (!state.tutorialDone) return
      const systemId = action.slice("fleet-lane:".length)
      if (!empire || systemId === state.currentSystemId || !state.catalog.some((entry) => entry.id === systemId)) return
      for (const fleet of empire.fleets) sendPlayerFleet(fleet, systemId)
      return
    }
    if (action.startsWith("alloc:")) {
      const [, key, dir] = action.split(":")
      if (key !== "food" && key !== "industry" && key !== "research") return
      const allocation = { ...colony.allocation }
      allocation[key] = Math.max(0, allocation[key] + (dir === "1" ? 0.1 : -0.1))
      colony.allocation = normalizeAllocation(allocation)
      return
    }
    if (action === "queue-cancel") {
      if (!state.tutorialDone) return
      cancelHeadJob(colony)
      return
    }
    if (action.startsWith("queue-building:")) {
      const id = action.slice("queue-building:".length)
      const building = BUILDINGS.find((entry) => entry.id === id)
      if (!building) return
      if (building.techId && !state.research.known.includes(building.techId)) return
      const owned = colony.buildings.find((entry) => entry.id === building.id)?.count ?? 0
      if (owned >= building.limit || colony.stockpile.industry < building.cost) return
      colony.queue.push({ id: `b-${building.id}-${colony.queue.length}`, kind: "building", targetId: building.id, cost: building.cost, spent: 0, duration: 1, elapsed: 0 })
    }
    if (action.startsWith("stance:")) {
      const [, empireId, stance] = action.split(":")
      if (!empireId || !isStance(stance)) return
      state.relations = setStance(setStance(state.relations, "player", empireId, stance), empireId, "player", stance)
      if (!state.tutorialDone) return
      const empire = state.empires.find((entry) => entry.id === empireId)
      if (!empire) return
      orderFleetForStance(empire, stance, state.currentSystemId)
      if (stance === "war") return
      for (const fleet of empire.fleets) releaseContact(state, fleet.id)
    }
  }

  private trainGarrison(): void {
    const state = this.state
    if (!state) return
    const body = cardColony(state)
    if (!body) return
    const colony = state.empires.find((empire) => empire.isPlayer)?.colonies.find((entry) => entry.systemId === state.currentSystemId && entry.bodyId === body.id)
    if (!colony) return
    queueGarrison(state, colony)
  }

  private queueShip(): void {
    const state = this.state
    const colony = state ? activeColony(state) : null
    if (!state || !colony) return
    const design = deriveDesign(state.fitting, state.research.known)
    if (!design.valid || colony.stockpile.industry < design.cost) return
    colony.queue.push({ id: `s-${colony.queue.length}`, kind: "ship", targetId: state.fitting.id, cost: design.cost, spent: 0, duration: 1, elapsed: 0 })
  }

  private refreshPreview(): void {
    this.preview = createUniverse(this.draftSeed.trim() || "solace", this.draftName, false)
    if (this.screen === "menu") this.world.setUniverse(this.preview)
  }

  private onKeyDown(event: KeyboardEvent): void {
    if (event.target instanceof HTMLInputElement) return
    this.keys.add(event.code)
    if (event.repeat) return
    if (event.code === "Escape") {
      if (this.screen === "playing") {
        this.keys.clear()
        this.screen = "pause"
        this.shell.showPause(this.state)
      } else if (this.screen === "pause") {
        this.onAction("resume")
      } else if (this.screen === "chart") {
        this.onAction("back")
      }
      return
    }
    if (this.screen !== "playing") return
    if (["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
      event.preventDefault()
    }
    if (event.code === "KeyM") this.pending.toggleMap = true
    if (event.code === "KeyF") this.pending.survey = true
    if (event.code === "KeyG") this.pending.toggleYard = true
    if (event.code === "KeyC") this.pending.queueScout = true
    if (event.code === "KeyJ") {
      this.laneColonyId = null
      this.pending.jump = true
    }
    if (event.code === "KeyN") this.pending.colonize = true
    if (event.code === "Digit1") this.pending.standing = "hold"
    if (event.code === "Digit2") this.pending.standing = "patrol"
    if (event.code === "Digit3") this.pending.standing = "mine"
  }

  private intentFromKeys(): Intent {
    const thrust = (this.keys.has("KeyW") || this.keys.has("ArrowUp") ? 1 : 0) + (this.keys.has("KeyS") || this.keys.has("ArrowDown") ? -1 : 0)
    const turn = (this.keys.has("KeyA") || this.keys.has("ArrowLeft") ? 1 : 0) + (this.keys.has("KeyD") || this.keys.has("ArrowRight") ? -1 : 0)
    return { ...this.pending, thrust, turn, fire: this.keys.has("Space") }
  }

  private noteBriefing(intent: Intent, beforeSurvey: string | null, beforeBuild: ColonyState["build"]): void {
    if (!this.state || this.state.tutorialDone) return
    if (this.state.tutorialStep !== this.seenStep) {
      this.seenStep = this.state.tutorialStep
      this.industryAtStart = homeBody(this.state).colony!.industry
      this.armed = false
    }
    const goal = BRIEFING[this.state.tutorialStep]?.goal
    if (!goal) return
    if (goal === "map" && intent.toggleMap) this.armed = true
    if (goal === "select-home" && intent.selectId === this.state.homeBodyId) this.armed = true
    if (goal === "thrust" && intent.thrust > 0) this.armed = true
    if (goal === "survey" && this.state.lastSurveyedId && this.state.lastSurveyedId !== beforeSurvey) this.armed = true
    if (goal === "queue" && homeBody(this.state).colony!.build && !beforeBuild) this.armed = true
    if (goal === "yard" && intent.toggleYard && this.state.view === "yard") this.armed = true
    if (goal === "standing" && intent.standing) this.armed = true
  }

  private advanceBriefing(fromButton = false): void {
    if (!this.state || this.state.tutorialDone) return
    const view = briefingView(this.state, this.industryAtStart, this.armed)
    if (!view) return
    const should = fromButton ? view.ready && !view.auto : view.auto
    if (!should) return
    this.state.tutorialStep += 1
    if (this.state.tutorialStep >= BRIEFING.length) {
      this.state.tutorialDone = true
      return
    }
    this.seenStep = this.state.tutorialStep
    this.industryAtStart = homeBody(this.state).colony!.industry
    this.armed = false
  }
}

function customRace(): RaceDraft {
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

function copyDesign(design: ShipDesignDraft): ShipDesignDraft {
  return { id: design.id, name: design.name, hullId: design.hullId, parts: design.parts.map((part) => ({ ...part })) }
}

function isStance(value: string | undefined): value is Stance {
  return value === "peace" || value === "truce" || value === "trade" || value === "alliance" || value === "war"
}

function emptyIntent(): Intent {
  return {
    thrust: 0,
    turn: 0,
    survey: false,
    bombard: false,
    queueScout: false,
    colonize: false,
    jump: false,
    fire: false,
    standing: null,
    toggleMap: false,
    toggleYard: false
  }
}

function randomSeed(): string {
  const words = ["solace", "harbor", "keel", "mir", "amber", "quiet", "loran", "vesper"]
  const word = words[Math.floor(Math.random() * words.length)] ?? "solace"
  return `${word}-${Math.floor(1000 + Math.random() * 9000)}`
}
