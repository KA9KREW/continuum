import type { ShipDesignDraft } from "../domain"

/** The hull every new commander fits before the tree opens. */
export const POINT_FRIGATE: ShipDesignDraft = {
  id: "point-frigate",
  name: "Point Frigate",
  hullId: "frigate",
  parts: [
    { slot: "engine", componentId: "chemical-drive" },
    { slot: "armor", componentId: "titanium-plating" },
    { slot: "gun", componentId: "point-laser" }
  ]
}

/** A squadron with no design of its own flies this: a missile the point defense can reach. */
export const RAIDER: ShipDesignDraft = {
  id: "raider",
  name: "Raider",
  hullId: "frigate",
  parts: [
    { slot: "engine", componentId: "chemical-drive" },
    { slot: "gun", componentId: "nuclear-missile" },
    { slot: "pd", componentId: "point-defense" },
    { slot: "armor", componentId: "titanium-plating" }
  ]
}

/** Belt pirates fly this until an empire fields something worse. */
export const BELT_CUTTER: ShipDesignDraft = {
  id: "belt-cutter",
  name: "Belt Cutter",
  hullId: "frigate",
  parts: [
    { slot: "engine", componentId: "chemical-drive" },
    { slot: "gun-a", componentId: "point-laser" },
    { slot: "gun-b", componentId: "point-laser" }
  ]
}
