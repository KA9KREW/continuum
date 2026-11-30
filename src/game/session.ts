import { createUniverse } from "../sim/generate"
import { hasSave, loadSave, writeSave } from "../sim/save"
import { homeBody, nearestUnsurveyed } from "../sim/space"
import { tick } from "../sim/tick"
import type { ColonyState, Intent, UniverseState } from "../sim/types"
import { WorldView } from "../render/world"
import { Shell } from "../ui/shell"
import { BRIEFING, briefingView } from "../tutorial/briefing"

type Screen = "menu" | "chart" | "playing" | "pause"

export class Session {
  private readonly world: WorldView
  private readonly shell: Shell
  private screen: Screen = "menu"
  private chartReturn: "menu" | "pause" = "menu"
  private state: UniverseState | null = null
  private preview: UniverseState
  private draftName = "Commander"
  private draftSeed = randomSeed()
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
      const dt = Math.min(0.05, (now - this.last) / 1000)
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
      const intent = this.intentFromKeys()
      this.pending = emptyIntent()
      tick(this.state, dt, intent)
      this.noteBriefing(intent, beforeSurvey, beforeBuild)
      this.advanceBriefing()
      this.saveAccum += dt
      if (this.saveAccum > 5) {
        writeSave(this.state)
        this.saveAccum = 0
      }
      const step = BRIEFING[this.state.tutorialStep]
      const waypoint =
        !this.state.tutorialDone && step?.goal === "survey" ? (nearestUnsurveyed(this.state)?.id ?? null) : null
      this.world.sync(this.state, waypoint, false, dt)
      this.shell.updatePlay(this.state, briefingView(this.state, this.industryAtStart, this.armed))
      return
    }

    if (this.screen === "menu") {
      this.preview.universeSeconds += dt
      this.world.sync(this.preview, null, true, dt)
      return
    }

    const shown = this.state ?? this.preview
    this.world.sync(shown, null, this.screen !== "pause", dt)
  }

  private enterMenu(): void {
    this.screen = "menu"
    this.confirming = false
    this.preview = createUniverse(this.draftSeed, this.draftName, false)
    this.world.setUniverse(this.preview)
    this.shell.showMenu(this.draftName, this.draftSeed, hasSave(), false)
  }

  private begin(tutorial: boolean): void {
    this.state = createUniverse(this.draftSeed, this.draftName, tutorial)
    this.seenStep = -1
    this.armed = false
    this.saveAccum = 0
    writeSave(this.state)
    this.screen = "playing"
    this.world.setUniverse(this.state)
    this.shell.showPlay()
  }

  private onAction(action: string): void {
    if (action.startsWith("name:")) {
      this.draftName = action.slice(5)
      return
    }
    if (action.startsWith("seed:")) {
      this.draftSeed = action.slice(5)
      this.refreshPreview()
      return
    }
    switch (action) {
      case "random-seed":
        this.draftSeed = randomSeed()
        this.refreshPreview()
        this.shell.showMenu(this.draftName, this.draftSeed, hasSave(), this.confirming)
        break
      case "begin-briefing":
      case "begin-free":
        this.pendingTutorial = action === "begin-briefing"
        if (hasSave()) {
          this.confirming = true
          this.shell.showMenu(this.draftName, this.draftSeed, true, true)
        } else {
          this.begin(this.pendingTutorial)
        }
        break
      case "overwrite-yes":
        this.begin(this.pendingTutorial)
        break
      case "overwrite-no":
        this.confirming = false
        this.shell.showMenu(this.draftName, this.draftSeed, true, false)
        break
      case "continue": {
        const loaded = loadSave()
        if (!loaded) return
        this.state = loaded
        this.seenStep = -1
        this.screen = "playing"
        this.world.setUniverse(this.state)
        this.shell.showPlay()
        break
      }
      case "chart":
        this.chartReturn = this.screen === "pause" ? "pause" : "menu"
        this.screen = "chart"
        this.shell.showChart()
        break
      case "back":
        if (this.chartReturn === "pause") {
          this.screen = "pause"
          this.shell.showPause()
        } else this.enterMenu()
        break
      case "resume":
        if (!this.state) return
        this.screen = "playing"
        this.shell.showPlay()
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
      case "queue":
        this.pending.queueScout = true
        break
      case "colonize":
        this.pending.colonize = true
        break
      case "jump":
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
      default:
        break
    }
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
        this.shell.showPause()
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
    if (event.code === "KeyJ") this.pending.jump = true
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

function emptyIntent(): Intent {
  return {
    thrust: 0,
    turn: 0,
    survey: false,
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
