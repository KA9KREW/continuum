import * as THREE from "three"
import { bodyPosition, gatesFor } from "../sim/space"
import type { UniverseState } from "../sim/types"
import {
  createBeacon,
  createBody,
  createShip,
  createSky,
  createStar,
  createTrooper,
  createWaypoint,
  createYard
} from "./placeholders"

export class WorldView {
  readonly canvas: HTMLCanvasElement
  private readonly renderer: THREE.WebGLRenderer
  private readonly camera = new THREE.PerspectiveCamera(55, 1, 0.1, 8000)
  private readonly scene = new THREE.Scene()
  private readonly system = new THREE.Group()
  private readonly yard = new THREE.Group()
  private readonly sky: THREE.Points
  private readonly starLight = new THREE.PointLight(0xffd7a1, 80, 0, 1.4)
  private readonly raycaster = new THREE.Raycaster()
  private readonly pointer = new THREE.Vector2()
  private readonly lookTarget = new THREE.Vector3()
  private readonly desired = new THREE.Vector3()
  private bodies = new Map<string, THREE.Object3D>()
  private pickers = new Map<string, THREE.Object3D>()
  private ships = new Map<string, THREE.Group>()
  private orbits: THREE.LineLoop[] = []
  private beacon: THREE.Object3D | null = null
  private waypoint: THREE.Object3D
  private trooper: THREE.Group
  private builtFor: string | null = null

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true })
    this.renderer.setClearColor(0x07080d)
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.sky = createSky(900)
    this.scene.add(this.sky)
    this.scene.add(new THREE.AmbientLight(0x8ea0c0, 0.55))
    this.scene.add(new THREE.DirectionalLight(0xf2efe6, 1.1))
    this.starLight.position.set(0, 0, 0)
    this.scene.add(this.starLight)
    this.scene.add(this.system)
    this.scene.add(this.yard)
    this.waypoint = createWaypoint()
    this.waypoint.visible = false
    this.scene.add(this.waypoint)
    this.trooper = createTrooper()
    this.yard.add(this.trooper)
    this.resize()
  }

  resize(): void {
    const width = window.innerWidth
    const height = window.innerHeight
    this.camera.aspect = width / Math.max(1, height)
    this.camera.updateProjectionMatrix()
    this.renderer.setSize(width, height, false)
  }

  setUniverse(state: UniverseState): void {
    this.clearSystem()
    const star = createStar(state.star.starClass)
    star.scale.setScalar(state.star.radius)
    star.userData.bodyId = "star"
    this.system.add(star)
    this.system.add(this.picker("star", 18))
    this.starLight.color.set(0xffd7a1)
    this.starLight.intensity = state.star.starClass === "black-hole" ? 8 : 90

    for (const body of state.bodies) {
      const mesh = createBody(body.kind)
      mesh.scale.setScalar(body.kind === "asteroid-belt" ? body.radius : body.radius)
      mesh.userData.bodyId = body.id
      this.system.add(mesh)
      this.bodies.set(body.id, mesh)
      this.system.add(this.picker(body.id, Math.max(body.radius * 2.4, 14)))
      this.orbits.push(this.orbit(body.orbitAu * 70))
    }

    const home = this.bodies.get(state.homeBodyId)
    if (home) {
      this.beacon = createBeacon()
      home.add(this.beacon)
    }

    for (const gate of gatesFor(state)) {
      const marker = createWaypoint()
      marker.scale.setScalar(3.2)
      marker.userData.bodyId = `gate:${gate.id}`
      marker.position.set(gate.x, 6, gate.z)
      this.system.add(marker)
      this.system.add(this.picker(`gate:${gate.id}`, 18))
      this.pickers.get(`gate:${gate.id}`)?.position.set(gate.x, 0, gate.z)
    }

    for (const ship of state.ships) this.ensureShip(ship.hull, ship.id)

    for (const child of [...this.yard.children]) {
      this.yard.remove(child)
      disposeObject(child)
    }
    const padBody = state.bodies.find((body) => body.colony) ?? state.bodies.find((body) => body.kind !== "asteroid-belt") ?? state.bodies[0]
    const pad = createYard(padBody?.kind ?? "barren")
    this.yard.add(pad)
    this.trooper = createTrooper()
    this.yard.add(this.trooper)
    this.builtFor = `${state.seed}:${state.currentSystemId}`
  }

  private picker(id: string, radius: number): THREE.Mesh {
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 10, 8),
      new THREE.MeshBasicMaterial({ visible: false })
    )
    mesh.userData.bodyId = id
    this.pickers.set(id, mesh)
    return mesh
  }

  private orbit(radius: number): THREE.LineLoop {
    const points: THREE.Vector3[] = []
    for (let i = 0; i < 128; i++) {
      const angle = (i / 128) * Math.PI * 2
      points.push(new THREE.Vector3(Math.cos(angle) * radius, 0, Math.sin(angle) * radius))
    }
    const line = new THREE.LineLoop(
      new THREE.BufferGeometry().setFromPoints(points),
      new THREE.LineBasicMaterial({ color: 0xc6b48a, transparent: true, opacity: 0.28 })
    )
    line.raycast = () => {}
    this.system.add(line)
    return line
  }

  private ensureShip(hull: UniverseState["ships"][number]["hull"], id: string): void {
    if (this.ships.has(id)) return
    const mesh = createShip(hull)
    mesh.scale.setScalar(hull === "scout" ? 1.15 : 1.7)
    this.system.add(mesh)
    this.ships.set(id, mesh)
  }

  sync(state: UniverseState, waypointId: string | null, preview: boolean, dt: number): void {
    if (this.builtFor !== `${state.seed}:${state.currentSystemId}`) this.setUniverse(state)
    for (const [id, mesh] of this.ships) {
      if (state.ships.some((ship) => ship.id === id)) continue
      this.system.remove(mesh)
      disposeObject(mesh)
      this.ships.delete(id)
    }
    for (const ship of state.ships) this.ensureShip(ship.hull, ship.id)

    const yardMode = state.view === "yard" && !preview
    this.system.visible = !yardMode
    this.yard.visible = yardMode
    this.starLight.intensity = yardMode ? 4 : 90

    for (const body of state.bodies) {
      const mesh = this.bodies.get(body.id)
      if (!mesh) continue
      const position = bodyPosition(body, state.universeSeconds)
      mesh.position.set(position.x, 0, position.z)
      this.pickers.get(body.id)?.position.set(position.x, 0, position.z)
      mesh.rotation.y += dt * 0.15
    }

    if (this.beacon) {
      this.beacon.rotation.z = state.universeSeconds * 0.5
    }

    for (const ship of state.ships) {
      const mesh = this.ships.get(ship.id)
      if (!mesh) continue
      mesh.position.set(ship.x, 0, ship.z)
      mesh.rotation.y = ship.heading
      const base = ship.hull === "scout" ? 1.15 : ship.hull === "pirate" ? 1.55 : 1.7
      mesh.scale.setScalar(base * (0.75 + 0.25 * (ship.hp / Math.max(1, ship.hpMax))))
      const engine = mesh.getObjectByName("engine")
      if (engine) engine.visible = ship.speed > 1
    }

    if (waypointId && !yardMode) {
      const body = state.bodies.find((entry) => entry.id === waypointId)
      if (body) {
        const position = bodyPosition(body, state.universeSeconds)
        this.waypoint.visible = true
        this.waypoint.position.set(position.x, body.radius + 5 + Math.sin(state.universeSeconds * 3) * 0.6, position.z)
      }
    } else {
      this.waypoint.visible = false
    }

    this.trooper.position.set(state.yardX, 0, state.yardZ)
    this.trooper.rotation.y = state.yardHeading

    this.sky.position.copy(this.camera.position)
    this.frameCamera(state, preview, dt)
    this.renderer.render(this.scene, this.camera)
  }

  pick(clientX: number, clientY: number): string | null {
    const rect = this.canvas.getBoundingClientRect()
    this.pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1
    this.pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1
    this.raycaster.setFromCamera(this.pointer, this.camera)
    const hits = this.raycaster.intersectObjects(this.system.children, true)
    for (const hit of hits) {
      let object: THREE.Object3D | null = hit.object
      while (object) {
        if (typeof object.userData.bodyId === "string") return object.userData.bodyId
        object = object.parent
      }
    }
    return null
  }

  private frameCamera(state: UniverseState, preview: boolean, dt: number): void {
    const ship = state.ships.find((entry) => entry.id === state.playerShipId)
    if (preview) {
      const spin = state.universeSeconds * 0.08
      this.desired.set(Math.sin(spin) * 180, 80, Math.cos(spin) * 180)
      this.lookTarget.set(0, 0, 0)
    } else if (state.view === "yard") {
      this.desired.set(state.yardX - Math.sin(state.yardHeading) * 22, 16, state.yardZ - Math.cos(state.yardHeading) * 22)
      this.lookTarget.set(state.yardX, 1.4, state.yardZ)
    } else if (state.view === "map" && ship) {
      this.desired.set(ship.x, 170, ship.z + 0.1)
      this.lookTarget.set(ship.x, 0, ship.z)
    } else if (ship) {
      this.desired.set(ship.x - Math.sin(ship.heading) * 16, 7, ship.z - Math.cos(ship.heading) * 16)
      this.lookTarget.set(ship.x + Math.sin(ship.heading) * 8, 0.5, ship.z + Math.cos(ship.heading) * 8)
    }
    const blend = 1 - Math.exp(-dt * 4)
    this.camera.position.lerp(this.desired, preview ? 1 : blend)
    this.camera.lookAt(this.lookTarget)
  }

  private clearSystem(): void {
    for (const child of [...this.system.children]) {
      this.system.remove(child)
      disposeObject(child)
    }
    this.bodies.clear()
    this.pickers.clear()
    this.ships.clear()
    this.orbits = []
    this.beacon = null
  }
}

function disposeObject(object: THREE.Object3D): void {
  object.traverse((child) => {
    const mesh = child as THREE.Mesh
    mesh.geometry?.dispose()
    const material = mesh.material
    if (Array.isArray(material)) material.forEach((entry) => entry.dispose())
    else material?.dispose()
  })
}
