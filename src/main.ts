import "./style.css"
import { Session } from "./game/session"

const canvas = document.querySelector("#space")
const root = document.querySelector("#ui")
if (!(canvas instanceof HTMLCanvasElement) || !(root instanceof HTMLElement)) {
  throw new Error("Continuum failed to find its canvas")
}

new Session(canvas, root).start()
