import { describe, expect, it } from "vitest"
import { cancelHeadJob } from "../src/sim/colony/economy"
import { createUniverse } from "../src/sim/generate"

describe("colony queue cancel", () => {
  it("removes the head job and leaves the following job at the head", () => {
    const state = createUniverse("queue-cancel", "Ada", false)
    const colony = state.empires.find((empire) => empire.isPlayer)!.colonies[0]!
    colony.queue = [
      { id: "first", kind: "building", targetId: "farm", cost: 10, spent: 4, duration: 1, elapsed: 0 },
      { id: "second", kind: "ship", targetId: "point-frigate", cost: 20, spent: 0, duration: 1, elapsed: 0 }
    ]
    cancelHeadJob(colony)
    expect(colony.queue.map((job) => job.id)).toEqual(["second"])
  })
})
