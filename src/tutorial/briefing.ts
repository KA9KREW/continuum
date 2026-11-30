import { BODY_BLURB, BODY_LABEL, STAR_BLURB, STAR_LABEL, habitabilityBand, mineralBand, siteLine } from "../sim/catalog"
import { findBody, homeBody, nearestUnsurveyed } from "../sim/space"
import type { UniverseState } from "../sim/types"

export type Goal =
  | "next"
  | "map"
  | "select-home"
  | "industry"
  | "queue"
  | "thrust"
  | "survey"
  | "yard"
  | "standing"

export interface BriefingStep {
  goal: Goal
  title: string
  objective: string
  body: (state: UniverseState) => string
}

export interface BriefingView {
  index: number
  total: number
  title: string
  body: string
  objective: string
  ready: boolean
  auto: boolean
}

function surveyedCopy(state: UniverseState): string {
  const body = findBody(state, state.lastSurveyedId)
  if (!body) {
    return "A survey turns a point of light into a sheet: class, habitability, minerals, and whether anyone can live there."
  }
  return `${body.name} is ${BODY_LABEL[body.kind].toLowerCase()}. ${BODY_BLURB[body.kind]} Habitability ${body.habitability} (${habitabilityBand(body.habitability).toLowerCase()}). Minerals ${body.minerals} (${mineralBand(body.minerals).toLowerCase()}). ${siteLine(body.kind)}`
}

export const BRIEFING: readonly BriefingStep[] = [
  {
    goal: "next",
    title: "Briefing",
    objective: "Read this, then continue.",
    body: (state) =>
      `${state.commander}, you are in orbit of a home world in the ${state.systemName} system. The star, the orbits, and every planet class come from one galaxy seed. This starter keeps that save on your machine. Learn the loop before you think about the rest of the arm.`
  },
  {
    goal: "map",
    title: "The chart",
    objective: "Press M to open the system chart.",
    body: (state) =>
      `${state.star.name} is ${STAR_LABEL[state.star.starClass]}. ${STAR_BLURB[state.star.starClass]} Press M for a top-down chart of the system. Press M again to sit the helm.`
  },
  {
    goal: "select-home",
    title: "Home world",
    objective: "Click your home world.",
    body: (state) => {
      const home = homeBody(state)
      return `${home.name} carries the beacon. Click it. The sheet on the left is the entire planet: class, habitability, minerals. You do not hike the rest of it.`
    }
  },
  {
    goal: "next",
    title: "How a world is classed",
    objective: "Read the sheet, then continue.",
    body: (state) => {
      const home = homeBody(state)
      return `${home.name} is ${BODY_LABEL[home.kind].toLowerCase()}. Habitability ${home.habitability}, ${habitabilityBand(home.habitability).toLowerCase()}. Minerals ${home.minerals}, ${mineralBand(home.minerals).toLowerCase()}. ${BODY_BLURB[home.kind]} Gas giants, ice giants, and asteroid belts are never colonies. Radiated, toxic, and inferno worlds are hostile sheets.`
    }
  },
  {
    goal: "industry",
    title: "The clock",
    objective: "Watch industry rise.",
    body: (state) => {
      const home = homeBody(state)
      return `Industry on ${home.name} is ${home.colony!.industry.toFixed(1)}. It climbs while you read this, and it would keep climbing if you left the chair. In the live universe, a weekday absence is protected from raids. Saturday and Sunday UTC, that protection is off. Here, you only need to see the number move.`
    }
  },
  {
    goal: "queue",
    title: "Lay a keel",
    objective: "Queue a scout. It costs 30 industry.",
    body: () =>
      "A colony spends industry on hulls. Put a scout on the ways from the colony card, or press C. The hull finishes on the clock and appears in orbit."
  },
  {
    goal: "thrust",
    title: "The helm",
    objective: "Thrust with W.",
    body: () =>
      "Leave the chart if it is open. W thrusts, S brakes, A and D turn. The hull in front of you is a stand-in. The shape can change later. The handling is the loop."
  },
  {
    goal: "survey",
    title: "Survey",
    objective: "Fly in close and survey the marked world.",
    body: (state) => {
      const target = nearestUnsurveyed(state)
      if (!target) return "Every body in this system is already on a sheet."
      return `${target.name} is still unscanned. The amber mark sits on it. Fly in close and press F, or use Survey on the sheet. Until you do, it is only a point of light.`
    }
  },
  {
    goal: "next",
    title: "The sheet",
    objective: "Read what the survey found.",
    body: surveyedCopy
  },
  {
    goal: "yard",
    title: "The yard",
    objective: "Return to your home world and press G.",
    body: (state) => {
      const home = homeBody(state)
      return `Set down on ${home.name}. Press G when you are close. The pad is the only ground: a habitat, a mine, and turret sockets. Raids and bombardment will happen on a yard like this. The rest of the planet stays a sheet.`
    }
  },
  {
    goal: "standing",
    title: "Standing orders",
    objective: "Choose hold, patrol, or mine.",
    body: () =>
      "The ship can work while you walk the pad or leave the helm. 1 holds position, 2 patrols, 3 mines the richest surveyed body. The buttons on the colony card do the same."
  },
  {
    goal: "next",
    title: "Clear",
    objective: "Close the briefing.",
    body: (state) =>
      `You can read a world, grow ${homeBody(state).name}, and fly this system. The scout joins you when the ways finish. Other commanders and the rest of the arm are outside this starter. Replay the briefing any time from the pause menu.`
  }
]

export function briefingView(state: UniverseState, industryAtStart: number, armed: boolean): BriefingView | null {
  if (state.tutorialDone) return null
  const step = BRIEFING[state.tutorialStep]
  if (!step) return null
  const colony = homeBody(state).colony!
  const industryReady = colony.industry > industryAtStart + 0.2
  const queued = Boolean(colony.build) || state.ships.some((ship) => ship.hull === "scout")
  const nothingToSurvey = nearestUnsurveyed(state) == null
  let ready = false
  let auto = false
  switch (step.goal) {
    case "next":
      ready = true
      break
    case "industry":
      ready = industryReady
      auto = industryReady
      break
    case "queue":
      ready = armed || queued
      auto = armed
      break
    case "survey":
      ready = armed || nothingToSurvey
      auto = ready
      break
    default:
      ready = armed
      auto = armed
      break
  }
  return {
    index: state.tutorialStep,
    total: BRIEFING.length,
    title: step.title,
    body: step.body(state),
    objective: step.objective,
    ready,
    auto
  }
}
