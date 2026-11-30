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
