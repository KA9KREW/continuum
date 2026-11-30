/**
 * Stand-in meshes. Replace a builder without renaming it.
 * Gameplay radii live on the sim; these shapes are only what the camera sees.
 */
import * as THREE from "three"
import type { BodyKind, Hull, StarClass } from "../sim/types"

export const PLANET_COLOR: Record<BodyKind, string> = {
  terran: "#3d9a5b",
  jungle: "#1f6b32",
  ocean: "#1e6aa8",
  swamp: "#5a6e38",
  desert: "#c4a15a",
  arid: "#a67c52",
  tundra: "#c5d0d8",
  barren: "#8d877e",
  radiated: "#9aaa4a",
  toxic: "#7d9a3c",
  inferno: "#c4512c",
  "gas-giant": "#d2b48a",
  "ice-giant": "#8ec4d4",
  "asteroid-belt": "#9a9084"
}

export const STAR_COLOR: Record<StarClass, string> = {
  O: "#9bb6ff",
  B: "#c5d4ff",
  A: "#f4f6ff",
  F: "#fff4d2",
  G: "#ffd56a",
  K: "#ffb15a",
  M: "#ff6a4a",
  "brown-dwarf": "#a85a32",
  "white-dwarf": "#e7f3ff",
  neutron: "#d7e6ff",
  "black-hole": "#14080c"
}

const HABITABLE = new Set<BodyKind>(["terran", "jungle", "ocean", "swamp", "desert", "arid", "tundra"])

function standard(color: string, roughness = 0.72): THREE.MeshStandardMaterial {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0.04 })
}

export function createStar(starClass: StarClass): THREE.Object3D {
  const group = new THREE.Group()
  const color = STAR_COLOR[starClass]
  if (starClass === "black-hole") {
    const hole = new THREE.Mesh(new THREE.SphereGeometry(0.45, 24, 16), new THREE.MeshBasicMaterial({ color: 0x050208 }))
    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(1.15, 0.08, 8, 48),
      new THREE.MeshBasicMaterial({ color: 0xffb15a })
    )
    ring.rotation.x = Math.PI / 2.5
    group.add(hole, ring)
    return group
  }
  const star = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 24), new THREE.MeshBasicMaterial({ color }))
  group.add(star)
  if (starClass === "neutron" || starClass === "white-dwarf") {
    star.scale.setScalar(0.55)
  }
  return group
}

export function createBody(kind: BodyKind): THREE.Object3D {
  const group = new THREE.Group()
  const color = PLANET_COLOR[kind]
  if (kind === "asteroid-belt") {
    for (let i = 0; i < 14; i++) {
      const angle = (i / 14) * Math.PI * 2
      const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18 + (i % 3) * 0.06, 0), standard(color, 0.9))
      rock.position.set(Math.cos(angle) * 1, ((i % 5) - 2) * 0.05, Math.sin(angle) * 1)
      rock.rotation.set(i, i * 0.3, 0)
      group.add(rock)
    }
    return group
  }

  const sphere = new THREE.Mesh(new THREE.SphereGeometry(1, 28, 20), standard(color, kind === "ocean" ? 0.35 : 0.82))
  if (kind === "gas-giant" || kind === "ice-giant") sphere.scale.y = 0.9
  group.add(sphere)

  if (kind === "gas-giant" || kind === "ice-giant") {
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(1.25, 0.045, 8, 40),
      standard(kind === "ice-giant" ? "#d5eef5" : "#8a623c", 0.6)
    )
    band.rotation.x = Math.PI / 2.3
    group.add(band)
  }

  if (HABITABLE.has(kind)) {
    const air = new THREE.Mesh(
      new THREE.SphereGeometry(1.12, 24, 18),
      new THREE.MeshBasicMaterial({ color: 0xb7d7ff, transparent: true, opacity: 0.16, side: THREE.BackSide })
    )
    group.add(air)
  }
  return group
}

export function createShip(hull: Hull): THREE.Group {
  const group = new THREE.Group()
  const hullColor = hull === "pirate" ? "#c4512c" : hull === "starter" ? "#d7d1c5" : "#9eb8c8"
  const body = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.32, 2.1), standard(hullColor, 0.45))
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.7, 4), standard(hullColor, 0.4))
  nose.rotation.x = Math.PI / 2
  nose.position.z = 1.3
  const wingL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.45), standard("#8d8680", 0.5))
  const wingR = wingL.clone()
  wingL.position.set(-0.7, 0, -0.2)
  wingR.position.set(0.7, 0, -0.2)
  const cockpit = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.16, 0.4),
    new THREE.MeshStandardMaterial({ color: "#e7c27a", emissive: "#e7c27a", emissiveIntensity: 0.4, roughness: 0.3 })
  )
  cockpit.position.set(0, 0.22, 0.3)
  const engine = new THREE.Mesh(
    new THREE.SphereGeometry(0.16, 12, 10),
    new THREE.MeshBasicMaterial({ color: "#ffb15a" })
  )
  engine.name = "engine"
  engine.position.set(0, 0, -1.15)
  engine.visible = false
  group.add(body, nose, wingL, wingR, cockpit, engine)
  return group
}

export function createBeacon(): THREE.Mesh {
  const beacon = new THREE.Mesh(
    new THREE.TorusGeometry(1.55, 0.04, 8, 48),
    new THREE.MeshBasicMaterial({ color: "#e7c27a" })
  )
  beacon.rotation.x = Math.PI / 2
  return beacon
}

export function createWaypoint(): THREE.Mesh {
  return new THREE.Mesh(new THREE.OctahedronGeometry(1.3, 0), new THREE.MeshBasicMaterial({ color: "#e7c27a" }))
}

export function createYard(kind: BodyKind): THREE.Group {
  const group = new THREE.Group()
  const ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), standard(PLANET_COLOR[kind], 0.95))
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = false
  const habitat = new THREE.Mesh(new THREE.BoxGeometry(8, 5, 8), standard("#e4e0d8", 0.6))
  habitat.position.set(-8, 2.5, -4)
  const mine = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 4, 6), standard("#b87333", 0.55))
  mine.position.set(10, 2, 6)
  const turretA = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.9, 3.2, 6), standard("#5e676e", 0.4))
  turretA.position.set(14, 1.6, -12)
  const turretB = turretA.clone()
  turretB.position.set(-16, 1.6, 10)
  const coverA = new THREE.Mesh(new THREE.BoxGeometry(4, 1.4, 1.2), standard("#6e675f", 0.85))
  coverA.position.set(0, 0.7, 2)
  const coverB = coverA.clone()
  coverB.position.set(4, 0.7, -8)
  group.add(ground, habitat, mine, turretA, turretB, coverA, coverB)
  return group
}

export function createTrooper(): THREE.Group {
  const group = new THREE.Group()
  const suit = new THREE.Mesh(new THREE.CapsuleGeometry(0.45, 1.1, 4, 8), standard("#d9d3c7", 0.5))
  suit.position.y = 1.15
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.4, 0.18, 0.2),
    new THREE.MeshStandardMaterial({ color: "#7ec8c0", emissive: "#7ec8c0", emissiveIntensity: 0.35, roughness: 0.2 })
  )
  visor.position.set(0, 1.7, 0.32)
  group.add(suit, visor)
  return group
}

export function createSky(count: number): THREE.Points {
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const palette = Object.values(STAR_COLOR).map((hex) => new THREE.Color(hex))
  for (let i = 0; i < count; i++) {
    const radius = 500 + Math.random() * 700
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta)
    positions[i * 3 + 1] = radius * Math.cos(phi)
    positions[i * 3 + 2] = radius * Math.sin(phi) * Math.sin(theta)
    const color = palette[i % palette.length]!
    colors[i * 3] = color.r
    colors[i * 3 + 1] = color.g
    colors[i * 3 + 2] = color.b
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3))
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3))
  return new THREE.Points(
    geometry,
    new THREE.PointsMaterial({ size: 1.6, vertexColors: true, sizeAttenuation: true })
  )
}
