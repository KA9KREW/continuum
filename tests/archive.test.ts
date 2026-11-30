import { describe, expect, it } from "vitest"
import { bootArchive, parseArchive, takeArchive } from "../src/sim/archive"
import { createUniverse } from "../src/sim/generate"
import { LIVE_SAVE_KEY, writeSave } from "../src/sim/save"

describe("archive", () => {
  it("rounds the snapshot through seed, time, and owners, and an offline boot refuses the live save", () => {
    const state = createUniverse("archive", "Ada", false)
    const marked = state.empires.find((empire) => !empire.isPlayer)!.colonies[0]!
    marked.ownerId = "player"
    state.universeSeconds = 1440
    const archive = parseArchive(JSON.stringify(takeArchive(state)))!
    const booted = bootArchive(archive)
    const owners = (empires: typeof state.empires) =>
      empires.flatMap((empire) => empire.colonies.map((colony) => `${colony.id}:${colony.ownerId}`)).sort()
    expect(booted.seed).toBe(state.seed)
    expect(booted.universeSeconds).toBe(state.universeSeconds)
    expect(owners(booted.empires)).toEqual(owners(state.empires))
    const writes: string[] = []
    writeSave(booted, {
      setItem(key) {
        writes.push(key)
      }
    })
    expect(booted.offline).toBe(true)
    expect(writes).not.toContain(LIVE_SAVE_KEY)
  })
})
