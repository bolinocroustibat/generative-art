import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// A pen drawing of a signed-distance sculpture. Each seed builds a scene of smooth unions,
// subtractions and intersections of spheres, rounded boxes, tori, capsules, cylinders and
// octahedra, under one of several layouts: a cluster, a carved block, a chain along a curve, a
// totem, a motif repeated over a grid or around an axis, or a scatter of small bodies on the
// floor. The scene is raymarched on the CPU, over several frames, into buffers of depth,
// normal, part and darkness (light, soft shadow and occlusion). The drawing is then made of
// ink only: contour lines are traced where the depth jumps or the normal folds, and the shade
// is hatched with evenly spaced streamlines whose density grows with the darkness. The strokes
// follow a field taken from the surface (circles around the up axis, the light or the view
// direction, or a fixed angle per part), and cross-hatch in the darks; some seeds stipple
// instead. A floor takes the cast shadows in lines that converge with the perspective, and a
// hatched panel can sit behind the sculpture. One to three inks of the palette on its lightest
// color, with paper grain.

type Vec3 = [number, number, number]
type Kind = "sphere" | "box" | "torus" | "capsule" | "cylinder" | "octahedron"
type Op = "union" | "subtract" | "intersect"
type Prim = {
	kind: Kind
	pos: Vec3
	m: number[]
	size: number[]
	extent: number
	op: Op
	k: number
	global: boolean
}
type Scene = {
	prims: Prim[]
	mirrorX: boolean
	mirrorZ: boolean
	grid: { cell: number; nx: number; nz: number } | null
	polar: number
	twist: number
}
// A hatching layer: a field, a spacing and the darkness from which it starts
type Layer = { family: number; sep: number; threshold: number }
type Style = "cross" | "parallel" | "contour" | "stipple"

const REGION_NONE = 0
const REGION_OBJECT = 1
const REGION_FLOOR = 2
const REGION_PANEL = 3

const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
]
const css = (c: Rgb, alpha = 1): string =>
	`rgba(${Math.round(c[0])}, ${Math.round(c[1])}, ${Math.round(c[2])}, ${alpha})`
const saturation = (c: Rgb): number =>
	(Math.max(...c) - Math.min(...c)) / (Math.max(...c) + 1)

const normalize = (v: Vec3): Vec3 => {
	const l = Math.hypot(v[0], v[1], v[2]) || 1
	return [v[0] / l, v[1] / l, v[2] / l]
}
const cross = (a: Vec3, b: Vec3): Vec3 => [
	a[1] * b[2] - a[2] * b[1],
	a[2] * b[0] - a[0] * b[2],
	a[0] * b[1] - a[1] * b[0],
]
const dot = (a: Vec3, b: Vec3): number =>
	a[0] * b[0] + a[1] * b[1] + a[2] * b[2]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let width = 0
	let height = 0
	let grain: HTMLCanvasElement | undefined

	// Scene and camera of the current seed
	let scene: Scene
	let eye: Vec3 = [0, 0, 0]
	let fw: Vec3 = [0, 0, 1]
	let ri: Vec3 = [1, 0, 0]
	let up: Vec3 = [0, 1, 0]
	let focal = 1.5
	let ortho = false
	let orthoHalf = 1
	let shiftX = 0
	let shiftY = 0
	let zoom = 1
	let light: Vec3 = [0, 1, 0]
	let floorY: number | null = null
	let tMax = 10
	let center: Vec3 = [0, 0, 0]
	let radius = 1

	// Buffers, one cell per `cell` css pixels
	let cell = 2.5
	let gw = 0
	let gh = 0
	let region: Uint8Array
	let depth: Float32Array
	let normal: Float32Array
	let part: Int16Array
	let dark: Float32Array
	let hitPos: Float32Array
	let row = 0
	let phase: "march" | "draw" | "done" = "done"

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		width = dimensions.width
		height = dimensions.height
		context = p.drawingContext as CanvasRenderingContext2D
		context.canvas.dataset.done = "false"
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// ---------- Scene ----------

	const rotation = (aligned: boolean): number[] => {
		const angle = (): number =>
			aligned ? (p.floor(p.random(8)) * Math.PI) / 4 : p.random(Math.PI * 2)
		const a = angle()
		const b = aligned && p.random(1) < 0.6 ? 0 : angle()
		const c = aligned && p.random(1) < 0.6 ? 0 : angle()
		const [ca, sa, cb, sb, cc, sc] = [
			Math.cos(a),
			Math.sin(a),
			Math.cos(b),
			Math.sin(b),
			Math.cos(c),
			Math.sin(c),
		]
		return [
			cb * cc,
			sa * sb * cc - ca * sc,
			ca * sb * cc + sa * sc,
			cb * sc,
			sa * sb * sc + ca * cc,
			ca * sb * sc - sa * cc,
			-sb,
			sa * cb,
			ca * cb,
		]
	}

	const shape = (kind: Kind, s: number): { size: number[]; extent: number } => {
		switch (kind) {
			case "sphere":
				return { size: [s], extent: s }
			case "box": {
				const b = [
					s * p.random(0.3, 1),
					s * p.random(0.3, 1),
					s * p.random(0.3, 1),
				]
				const round =
					Math.min(...b) * (p.random(1) < 0.5 ? 0.03 : p.random(0.4))
				return { size: [...b, round], extent: Math.hypot(b[0], b[1], b[2]) }
			}
			case "torus": {
				const r = s * p.random(0.12, 0.35)
				return { size: [s, r], extent: s + r }
			}
			case "capsule": {
				const h = s * p.random(0.3, 1.2)
				const r = s * p.random(0.18, 0.45)
				return { size: [h, r], extent: h + r }
			}
			case "cylinder": {
				const h = s * p.random(0.15, 1.2)
				const r = s * p.random(0.25, 0.9)
				return { size: [h, r], extent: Math.hypot(h, r) }
			}
			case "octahedron":
				return { size: [s * 1.3], extent: s * 1.3 }
		}
	}

	const randomKind = (weights: [Kind, number][]): Kind => {
		const total = weights.reduce((sum, [, w]) => sum + w, 0)
		let r = p.random(total)
		for (const [kind, w] of weights) {
			r -= w
			if (r <= 0) return kind
		}
		return weights[0][0]
	}

	const buildScene = (): Scene => {
		const prims: Prim[] = []
		const aligned = p.random(1) < 0.4
		const softness = p.random(1)
		const baseK =
			softness < 0.35
				? 0.004
				: softness < 0.75
					? p.random(0.03, 0.1)
					: p.random(0.12, 0.28)
		const kinds: [Kind, number][] = [
			["sphere", p.random(0.3, 3)],
			["box", p.random(0.5, 3)],
			["torus", p.random(0, 2)],
			["capsule", p.random(0, 2)],
			["cylinder", p.random(0, 2)],
			["octahedron", p.random(0, 1)],
		]
		const add = (
			kind: Kind,
			pos: Vec3,
			s: number,
			op: Op,
			options: { m?: number[]; k?: number; global?: boolean } = {},
		): Prim => {
			const { size, extent } = shape(kind, s)
			const prim: Prim = {
				kind,
				pos,
				m: options.m ?? rotation(aligned),
				size,
				extent,
				op,
				k: options.k ?? baseK * p.random(0.5, 1.5),
				global: options.global ?? false,
			}
			prims.push(prim)
			return prim
		}
		const inBall = (r: number): Vec3 => {
			for (;;) {
				const v: Vec3 = [p.random(-1, 1), p.random(-1, 1), p.random(-1, 1)]
				if (v[0] ** 2 + v[1] ** 2 + v[2] ** 2 <= 1) {
					return [v[0] * r, v[1] * r, v[2] * r]
				}
			}
		}
		const result: Scene = {
			prims,
			mirrorX: false,
			mirrorZ: false,
			grid: null,
			polar: 0,
			twist: 0,
		}
		const layout = p.random([
			"cluster",
			"carved",
			"chain",
			"totem",
			"grid",
			"polar",
			"scatter",
		])
		if (layout === "cluster") {
			const n = p.floor(p.random(6, 20))
			const stretch: Vec3 = [
				p.random(0.6, 1.4),
				p.random(0.5, 1.3),
				p.random(0.6, 1.4),
			]
			for (let i = 0; i < n; i++) {
				const pos = inBall(p.random(0.5, 0.9))
				const op: Op = i > 2 && p.random(1) < 0.25 ? "subtract" : "union"
				add(
					randomKind(kinds),
					[pos[0] * stretch[0], pos[1] * stretch[1], pos[2] * stretch[2]],
					p.random(0.15, 0.5) * (i < 3 ? 1.4 : 1),
					op,
				)
			}
			result.mirrorX = p.random(1) < 0.3
		} else if (layout === "carved") {
			const base = randomKind([
				["box", 3],
				["sphere", 2],
				["cylinder", 1.5],
				["torus", 0.8],
				["octahedron", 1],
			])
			add(base, [0, 0, 0], base === "torus" ? 0.8 : 0.85, "union", {
				m: rotation(true),
			})
			const n = p.floor(p.random(6, 26))
			const drillAligned = p.random(1) < 0.6
			for (let i = 0; i < n; i++) {
				const r = p.random(1)
				if (r < 0.45) {
					const drill = add(
						p.random(1) < 0.6 ? "cylinder" : "box",
						inBall(0.7),
						p.random(0.06, 0.24),
						"subtract",
						{ m: rotation(drillAligned), k: baseK * 0.5 },
					)
					if (drill.kind === "cylinder") drill.size[0] = 1.6
					else drill.size[1] = 1.6
					drill.extent = 1.7
				} else if (r < 0.75) {
					add(
						p.random(1) < 0.7 ? "sphere" : "box",
						inBall(0.95),
						p.random(0.1, 0.35),
						"subtract",
					)
				} else {
					add(randomKind(kinds), inBall(0.9), p.random(0.08, 0.3), "union")
				}
			}
			if (p.random(1) < 0.3) {
				add("sphere", [0, 0, 0], p.random(0.9, 1.05), "intersect", {
					k: baseK,
				})
			}
			result.mirrorX = p.random(1) < 0.25
			result.mirrorZ = result.mirrorX && p.random(1) < 0.5
		} else if (layout === "chain") {
			const n = p.floor(p.random(9, 28))
			const fx = p.floor(p.random(1, 4))
			const fy = p.floor(p.random(1, 4))
			const fz = p.floor(p.random(1, 4))
			const ph = [p.random(6.28), p.random(6.28), p.random(6.28)]
			const amp: Vec3 = [p.random(0.5, 1), p.random(0.4, 0.9), p.random(0.5, 1)]
			const closed = p.random(1) < 0.5
			const span = closed ? Math.PI * 2 : p.random(2, 5)
			const base = p.random(0.12, 0.28)
			const kind = p.random(1) < 0.5 ? randomKind(kinds) : null
			for (let i = 0; i < n; i++) {
				const t = (i / n) * span
				add(
					kind ?? randomKind(kinds),
					[
						Math.sin(fx * t + ph[0]) * amp[0],
						Math.sin(fy * t + ph[1]) * amp[1],
						Math.sin(fz * t + ph[2]) * amp[2],
					],
					base * (0.6 + 0.6 * Math.abs(Math.sin(t * 1.5))),
					"union",
				)
			}
		} else if (layout === "totem") {
			const n = p.floor(p.random(4, 10))
			let y = -1.1
			const step = 2.2 / n
			for (let i = 0; i < n; i++) {
				const s = step * p.random(0.55, 1.1)
				add(
					randomKind(kinds),
					[p.random(-0.12, 0.12), y + step / 2, p.random(-0.12, 0.12)],
					s,
					"union",
					{ m: rotation(true) },
				)
				y += step
				if (p.random(1) < 0.3) {
					add(
						p.random(1) < 0.5 ? "sphere" : "box",
						[p.random(-0.4, 0.4), y - step / 2, p.random(-0.4, 0.4)],
						s * p.random(0.3, 0.7),
						"subtract",
					)
				}
			}
			result.twist = p.random(1) < 0.3 ? p.random(-1.2, 1.2) : 0
			result.mirrorX = p.random(1) < 0.3
		} else if (layout === "grid" || layout === "polar") {
			const n = p.floor(p.random(2, 6))
			const unit =
				layout === "grid" ? p.random(0.22, 0.36) : p.random(0.2, 0.35)
			const offset: Vec3 =
				layout === "grid" ? [0, 0, 0] : [p.random(0.6, 1), 0, 0]
			for (let i = 0; i < n; i++) {
				const pos = inBall(unit * 0.8)
				add(
					randomKind(kinds),
					[pos[0] + offset[0], pos[1] * 1.5, pos[2]],
					unit * p.random(0.35, 0.8),
					i > 0 && p.random(1) < 0.3 ? "subtract" : "union",
				)
			}
			if (layout === "grid") {
				const nx = p.floor(p.random(1, 4))
				result.grid = {
					cell: unit * p.random(2.2, 3.2),
					nx,
					nz: p.random(1) < 0.3 ? 0 : p.floor(p.random(1, 4)),
				}
			} else {
				result.polar = p.floor(p.random(4, 13))
				if (p.random(1) < 0.5) {
					add(randomKind(kinds), [0, 0, 0], p.random(0.25, 0.5), "union", {
						global: true,
						m: rotation(true),
					})
				}
			}
		} else {
			// Scatter: separate small bodies on a disc, all of the same family or not
			const n = p.floor(p.random(12, 34))
			const kind = p.random(1) < 0.5 ? randomKind(kinds) : null
			const spread = p.random(0.9, 1.3)
			for (let i = 0; i < n; i++) {
				const a = p.random(Math.PI * 2)
				const r = Math.sqrt(p.random(1)) * spread
				const s = p.random(0.08, 0.28)
				add(
					kind ?? randomKind(kinds),
					[Math.cos(a) * r, -0.4 + s * p.random(0.3, 1), Math.sin(a) * r],
					s,
					"union",
					{ k: 0.004 },
				)
			}
		}
		return result
	}

	// Distance to the scene; `lastPart` keeps the index + 1 of the part at the surface
	let lastPart = 0
	const map = (x: number, y: number, z: number): number => {
		const s = scene
		let px = x
		let pz = z
		if (s.twist !== 0) {
			const a = s.twist * y
			const c = Math.cos(a)
			const sn = Math.sin(a)
			const nx = c * px - sn * pz
			pz = sn * px + c * pz
			px = nx
		}
		const gx = px
		const gy = y
		const gz = pz
		let rx = px
		const ry = y
		let rz = pz
		if (s.mirrorX) rx = Math.abs(rx)
		if (s.mirrorZ) rz = Math.abs(rz)
		if (s.grid) {
			const c = s.grid.cell
			rx -= c * Math.max(-s.grid.nx, Math.min(s.grid.nx, Math.round(rx / c)))
			rz -= c * Math.max(-s.grid.nz, Math.min(s.grid.nz, Math.round(rz / c)))
		}
		if (s.polar > 0) {
			const sector = (Math.PI * 2) / s.polar
			let a = Math.atan2(rz, rx)
			a = a - sector * Math.round(a / sector)
			const l = Math.hypot(rx, rz)
			rx = Math.cos(a) * l
			rz = Math.sin(a) * l
		}
		let d = 1e9
		let id = 0
		const prims = s.prims
		for (let i = 0; i < prims.length; i++) {
			const prim = prims[i]
			const qx = (prim.global ? gx : rx) - prim.pos[0]
			const qy = (prim.global ? gy : ry) - prim.pos[1]
			const qz = (prim.global ? gz : rz) - prim.pos[2]
			const k = prim.k
			if (prim.op !== "intersect") {
				const bound = Math.sqrt(qx * qx + qy * qy + qz * qz) - prim.extent
				if (prim.op === "union" && bound > d + k) continue
				if (prim.op === "subtract" && bound > k) continue
			}
			const m = prim.m
			const lx = m[0] * qx + m[1] * qy + m[2] * qz
			const ly = m[3] * qx + m[4] * qy + m[5] * qz
			const lz = m[6] * qx + m[7] * qy + m[8] * qz
			const sz = prim.size
			let e: number
			switch (prim.kind) {
				case "sphere":
					e = Math.sqrt(lx * lx + ly * ly + lz * lz) - sz[0]
					break
				case "box": {
					const r = sz[3]
					const bx = Math.abs(lx) - (sz[0] - r)
					const by = Math.abs(ly) - (sz[1] - r)
					const bz = Math.abs(lz) - (sz[2] - r)
					e =
						Math.hypot(Math.max(bx, 0), Math.max(by, 0), Math.max(bz, 0)) +
						Math.min(Math.max(bx, by, bz), 0) -
						r
					break
				}
				case "torus": {
					const qq = Math.sqrt(lx * lx + lz * lz) - sz[0]
					e = Math.sqrt(qq * qq + ly * ly) - sz[1]
					break
				}
				case "capsule": {
					const yy = ly - Math.max(-sz[0], Math.min(sz[0], ly))
					e = Math.sqrt(lx * lx + yy * yy + lz * lz) - sz[1]
					break
				}
				case "cylinder": {
					const dx = Math.sqrt(lx * lx + lz * lz) - sz[1]
					const dy = Math.abs(ly) - sz[0]
					e =
						Math.min(Math.max(dx, dy), 0) +
						Math.hypot(Math.max(dx, 0), Math.max(dy, 0))
					break
				}
				default:
					e = (Math.abs(lx) + Math.abs(ly) + Math.abs(lz) - sz[0]) * 0.57735027
			}
			if (i === 0 || d > 1e8) {
				d = e
				id = i + 1
				continue
			}
			if (prim.op === "union") {
				const h = Math.max(0, Math.min(1, 0.5 + (0.5 * (e - d)) / k))
				d = e + (d - e) * h - k * h * (1 - h)
				if (h < 0.5) id = i + 1
			} else if (prim.op === "subtract") {
				const h = Math.max(0, Math.min(1, 0.5 - (0.5 * (d + e)) / k))
				d = d + (-e - d) * h + k * h * (1 - h)
				if (h > 0.5) id = i + 1
			} else {
				const h = Math.max(0, Math.min(1, 0.5 - (0.5 * (e - d)) / k))
				d = e + (d - e) * h + k * h * (1 - h)
				if (h < 0.5) id = i + 1
			}
		}
		lastPart = id
		return s.twist !== 0 ? d * 0.6 : d
	}

	const sceneNormal = (x: number, y: number, z: number): Vec3 => {
		const e = 0.0015
		const a = map(x + e, y - e, z - e)
		const b = map(x - e, y - e, z + e)
		const c = map(x - e, y + e, z - e)
		const d = map(x + e, y + e, z + e)
		return normalize([a - b - c + d, -a - b + c + d, -a + b - c + d])
	}

	const softShadow = (x: number, y: number, z: number): number => {
		let res = 1
		let t = 0.02
		for (let i = 0; i < 48 && t < radius * 3; i++) {
			const h = map(x + light[0] * t, y + light[1] * t, z + light[2] * t)
			if (h < 0.001) return 0
			res = Math.min(res, (10 * h) / t)
			t += Math.max(0.01, h)
		}
		return Math.max(0, Math.min(1, res))
	}

	const occlusion = (x: number, y: number, z: number, n: Vec3): number => {
		let occ = 0
		let w = 1
		for (let i = 1; i <= 4; i++) {
			const h = 0.04 * i
			const d = map(x + n[0] * h, y + n[1] * h, z + n[2] * h)
			occ += (h - d) * w
			w *= 0.6
		}
		return Math.max(0, Math.min(1, 1 - occ * 3))
	}

	// Bounding sphere of the scene, then the lowest point of the surface
	const measureScene = (): void => {
		let r = 0
		for (const prim of scene.prims) {
			let reach = Math.hypot(...prim.pos) + prim.extent
			if (scene.grid && !prim.global) {
				reach += scene.grid.cell * Math.hypot(scene.grid.nx, scene.grid.nz)
			}
			if (prim.op !== "subtract") r = Math.max(r, reach)
		}
		radius = Math.max(0.3, r)
		let minY = Infinity
		const n = 28
		for (let i = 0; i < n; i++) {
			for (let j = 0; j < n; j++) {
				const x = ((i + 0.5) / n - 0.5) * 2 * radius
				const z = ((j + 0.5) / n - 0.5) * 2 * radius
				let t = 0
				const y0 = -radius - 0.5
				for (let s = 0; s < 80 && t < radius * 2 + 1; s++) {
					const d = map(x, y0 + t, z)
					if (d < 0.002) {
						minY = Math.min(minY, y0 + t)
						break
					}
					t += d
				}
			}
		}
		if (!Number.isFinite(minY)) minY = -radius
		floorY = minY
	}

	// ---------- Camera ----------

	const project = (x: number, y: number, z: number): [number, number] => {
		const cx = x - eye[0]
		const cy = y - eye[1]
		const cz = z - eye[2]
		const xc = cx * ri[0] + cy * ri[1] + cz * ri[2]
		const yc = cx * up[0] + cy * up[1] + cz * up[2]
		const zc = cx * fw[0] + cy * fw[1] + cz * fw[2]
		const s = (ortho ? 1 / orthoHalf : focal / Math.max(zc, 1e-4)) * zoom
		return [
			width / 2 + shiftX + xc * s * (height / 2),
			height / 2 + shiftY - yc * s * (height / 2),
		]
	}

	// Screen direction of a world direction v at point (x, y, z), as an angle
	const screenAngle = (x: number, y: number, z: number, v: Vec3): number => {
		const e = 0.01
		const a = project(x, y, z)
		const b = project(x + v[0] * e, y + v[1] * e, z + v[2] * e)
		return Math.atan2(b[1] - a[1], b[0] - a[0])
	}

	// ---------- Generation ----------

	let style: Style = "cross"
	let fieldAxis: Vec3 = [0, 1, 0]
	let partAngles: number[] = []
	let crossTurn = Math.PI / 2
	let floorAngle = 0
	let panelAngle = 0
	let panel: { cx: number; cy: number; r: number; band: boolean } | null = null
	let tone = 1
	let panelDark = 0.35

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		context.canvas.dataset.done = "false"
		scene = buildScene()
		const savedFloor = p.random(1) < 0.55
		measureScene()
		const lowest = floorY ?? -radius
		floorY = savedFloor
			? lowest - (p.random(1) < 0.7 ? 0 : p.random(0.1, 0.4))
			: null
		center = [0, 0, 0]

		// Camera on an orbit around the scene
		ortho = p.random(1) < 0.2
		const fov = p.random(0.45, 1.0)
		focal = 1 / Math.tan(fov / 2)
		const framing = p.random(0.75, 1.35)
		const az = p.random(Math.PI * 2)
		const el = floorY !== null ? p.random(0.15, 0.85) : p.random(-0.6, 1.2)
		const distance = ortho ? radius * 5 : (radius * framing) / Math.sin(fov / 2)
		orthoHalf = radius * framing
		const target: Vec3 = [
			center[0],
			center[1] + (floorY !== null ? p.random(-0.1, 0.2) * radius : 0),
			center[2],
		]
		eye = [
			target[0] + Math.cos(el) * Math.cos(az) * distance,
			target[1] + Math.sin(el) * distance,
			target[2] + Math.cos(el) * Math.sin(az) * distance,
		]
		fw = normalize([target[0] - eye[0], target[1] - eye[1], target[2] - eye[2]])
		ri = normalize(cross(fw, [0, 1, 0]))
		up = cross(ri, fw)
		tMax = distance + radius * 3
		const placement = p.random(["center", "center", "side", "bleed"])
		const fill =
			placement === "bleed" ? p.random(1.05, 1.4) : p.random(0.55, 0.82)
		const targetX =
			width / 2 +
			(placement === "side"
				? p.random([-1, 1]) * width * p.random(0.12, 0.2)
				: 0)
		const targetY = height / 2 + p.random(-0.03, 0.05) * height
		frame(fill, targetX, targetY)

		// Light from above, on either side of the view
		const la = az + p.random(0.6, 2.2) * (p.random(1) < 0.5 ? 1 : -1)
		const le = p.random(0.35, 1.2)
		light = normalize([
			Math.cos(le) * Math.cos(la),
			Math.sin(le),
			Math.cos(le) * Math.sin(la),
		])

		// Drawing style
		style = p.random(["cross", "cross", "parallel", "contour", "stipple"])
		const axisChoice = p.random(["up", "light", "random"])
		fieldAxis =
			axisChoice === "up"
				? [0, 1, 0]
				: axisChoice === "light"
					? light
					: normalize([p.random(-1, 1), p.random(-1, 1), p.random(-1, 1)])
		const baseAngle = p.random(Math.PI)
		const angleSpread = p.random(1) < 0.4 ? 0 : p.random(0.3, Math.PI / 2)
		partAngles = scene.prims.map(
			() => baseAngle + p.random(-1, 1) * angleSpread,
		)
		crossTurn = p.random([Math.PI / 2, Math.PI / 3, Math.PI / 4, -Math.PI / 3])
		floorAngle = p.random(Math.PI)
		panelAngle = p.random([
			Math.PI / 4,
			-Math.PI / 4,
			0,
			Math.PI / 2,
			p.random(Math.PI),
		])
		tone = p.random(0.7, 1.4)
		panel = null
		panelDark = p.random([0.3, 0.45, 0.7, 0.9])
		if (floorY === null && p.random(1) < 0.55) {
			const band = p.random(1) < 0.4
			panel = {
				cx: targetX + p.random(-0.15, 0.15) * width,
				cy: targetY + p.random(-0.1, 0.1) * height,
				r: height * p.random(0.3, 0.48),
				band,
			}
		}

		// Buffers
		cell = Math.max(1.6, Math.sqrt((width * height) / 200000))
		gw = Math.ceil(width / cell)
		gh = Math.ceil(height / cell)
		const n = gw * gh
		region = new Uint8Array(n)
		depth = new Float32Array(n)
		normal = new Float32Array(n * 3)
		part = new Int16Array(n)
		dark = new Float32Array(n)
		hitPos = new Float32Array(n * 3)
		row = 0
		phase = "march"
		p.loop()
	}

	// The ray through a point of the canvas
	const ray = (sx: number, sy: number): [Vec3, Vec3] => {
		const ux = (sx - width / 2 - shiftX) / ((height / 2) * zoom)
		const uy = -(sy - height / 2 - shiftY) / ((height / 2) * zoom)
		if (ortho) {
			return [
				[
					eye[0] + (ri[0] * ux + up[0] * uy) * orthoHalf,
					eye[1] + (ri[1] * ux + up[1] * uy) * orthoHalf,
					eye[2] + (ri[2] * ux + up[2] * uy) * orthoHalf,
				],
				fw,
			]
		}
		return [
			eye,
			normalize([
				fw[0] * focal + ri[0] * ux + up[0] * uy,
				fw[1] * focal + ri[1] * ux + up[1] * uy,
				fw[2] * focal + ri[2] * ux + up[2] * uy,
			]),
		]
	}

	// Distance along the ray to the sculpture, or -1
	const trace = (ro: Vec3, rd: Vec3, limit: number, steps: number): number => {
		// Skip the rays that miss the bounding sphere
		const ox = ro[0] - center[0]
		const oy = ro[1] - center[1]
		const oz = ro[2] - center[2]
		const b = ox * rd[0] + oy * rd[1] + oz * rd[2]
		const c = ox * ox + oy * oy + oz * oz - (radius + 0.05) ** 2
		const disc = b * b - c
		if (disc <= 0) return -1
		let t = Math.max(0, -b - Math.sqrt(disc))
		const tEnd = Math.min(limit, -b + Math.sqrt(disc))
		for (let s = 0; s < steps && t < tEnd; s++) {
			const d = map(ro[0] + rd[0] * t, ro[1] + rd[1] * t, ro[2] + rd[2] * t)
			if (d < 0.0008 * (1 + t)) return t
			t += d
		}
		return -1
	}

	// A coarse pass finds the sculpture on the canvas, then the zoom and shift place it
	const frame = (fill: number, targetX: number, targetY: number): void => {
		zoom = 1
		shiftX = 0
		shiftY = 0
		let x0 = Infinity
		let x1 = -Infinity
		let y0 = Infinity
		let y1 = -Infinity
		const step = Math.max(width, height) / 140
		for (let sy = step / 2; sy < height; sy += step) {
			for (let sx = step / 2; sx < width; sx += step) {
				const [ro, rd] = ray(sx, sy)
				if (trace(ro, rd, tMax, 80) < 0) continue
				x0 = Math.min(x0, sx)
				x1 = Math.max(x1, sx)
				y0 = Math.min(y0, sy)
				y1 = Math.max(y1, sy)
			}
		}
		if (!Number.isFinite(x0)) return
		const bw = x1 - x0 + step
		const bh = y1 - y0 + step
		zoom = Math.min((fill * height) / bh, (fill * width * 0.9) / bw)
		zoom = Math.max(0.3, Math.min(zoom, 3.5))
		shiftX = targetX - width / 2 - zoom * ((x0 + x1) / 2 - width / 2)
		shiftY = targetY - height / 2 - zoom * ((y0 + y1) / 2 - height / 2)
	}

	const marchCell = (i: number, j: number): void => {
		const index = j * gw + i
		const sx = (i + 0.5) * cell
		const sy = (j + 0.5) * cell
		const [ro, rd] = ray(sx, sy)
		let limit = tMax
		let tFloor = -1
		if (floorY !== null && rd[1] < -1e-4) {
			tFloor = (floorY - ro[1]) / rd[1]
			if (tFloor > 0) limit = Math.min(limit, tFloor)
		}
		const t = trace(ro, rd, limit, 160)
		if (t >= 0) {
			const x = ro[0] + rd[0] * t
			const y = ro[1] + rd[1] * t
			const z = ro[2] + rd[2] * t
			const nrm = sceneNormal(x, y, z)
			map(x, y, z)
			const id = lastPart
			const diffuse = Math.max(0, dot(nrm, light))
			const shadow =
				diffuse > 0
					? softShadow(
							x + nrm[0] * 0.003,
							y + nrm[1] * 0.003,
							z + nrm[2] * 0.003,
						)
					: 0
			const ao = occlusion(x, y, z, nrm)
			const lit = 0.04 + 0.96 * Math.sqrt(diffuse) * shadow
			const value = lit * (0.6 + 0.4 * ao)
			region[index] = REGION_OBJECT
			depth[index] = t
			normal.set(nrm, index * 3)
			hitPos.set([x, y, z], index * 3)
			part[index] = id
			dark[index] = Math.max(0, Math.min(1, (0.86 - value) / 0.8)) ** tone
			return
		}
		if (tFloor > 0 && floorY !== null && tFloor < 1e3) {
			const x = ro[0] + rd[0] * tFloor
			const z = ro[2] + rd[2] * tFloor
			const y = floorY
			const shadow = softShadow(x, y + 0.002, z)
			const ao = occlusion(x, y, z, [0, 1, 0])
			const fade = Math.exp(
				-((Math.hypot(x - center[0], z - center[2]) / (radius * 2.6)) ** 2),
			)
			const value = (0.25 + 0.75 * shadow) * (0.5 + 0.5 * ao)
			region[index] = REGION_FLOOR
			depth[index] = tFloor
			normal.set([0, 1, 0], index * 3)
			hitPos.set([x, y, z], index * 3)
			part[index] = 0
			dark[index] = Math.min(1, (1 - value) * fade * 1.1) ** tone
			return
		}
		if (panel) {
			const inside = panel.band
				? Math.abs(sx - panel.cx) < panel.r * 0.55
				: Math.hypot(sx - panel.cx, sy - panel.cy) < panel.r
			if (inside) {
				region[index] = REGION_PANEL
				dark[index] = panelDark
				part[index] = -1
				return
			}
		}
		region[index] = REGION_NONE
	}

	// ---------- Drawing ----------

	type Inks = { paper: Rgb; line: Rgb; second: Rgb; third: Rgb }

	const chooseInks = (): Inks => {
		const rgb = paletteToRgb(
			p,
			colors.length > 0 ? colors : ["#f2ecdf", "#1d1b22"],
		)
		const sorted = [...rgb].sort((a, b) => luminance(b) - luminance(a))
		let paper = sorted[0]
		if (luminance(paper) < 215) paper = mixRgb(paper, [246, 241, 230], 0.75)
		else paper = mixRgb(paper, [250, 248, 242], 0.2)
		const rest = sorted.slice(1)
		const darkest = rest.length > 0 ? rest[rest.length - 1] : [30, 28, 34]
		let line: Rgb = darkest as Rgb
		if (luminance(line) > 70) line = mixRgb(line, [20, 18, 24], 0.6)
		// Second and third inks: the most saturated colors that stand out from the paper
		const candidates = rest
			.filter((c) => c !== darkest)
			.sort((a, b) => saturation(b) - saturation(a))
		const fit = (c: Rgb | undefined): Rgb => {
			if (!c) return line
			let out = c
			for (let k = 0; k < 6 && luminance(paper) - luminance(out) < 90; k++) {
				out = mixRgb(out, line, 0.25)
			}
			return out
		}
		const picked = candidates.length > 0 ? p.random(candidates) : undefined
		const second = fit(picked)
		const third = fit(candidates.find((c) => c !== picked))
		return { paper, line, second, third }
	}

	const makeGrain = (): HTMLCanvasElement => {
		const size = 256
		const canvas = document.createElement("canvas")
		canvas.width = size
		canvas.height = size
		const g = canvas.getContext("2d")
		if (!g) return canvas
		const image = g.createImageData(size, size)
		for (let i = 0; i < size * size; i++) {
			const v = 236 + (Math.random() - 0.5) * 38
			image.data[i * 4] = v
			image.data[i * 4 + 1] = v
			image.data[i * 4 + 2] = v
			image.data[i * 4 + 3] = 255
		}
		g.putImageData(image, 0, 0)
		g.strokeStyle = "rgba(90, 80, 70, 0.25)"
		g.lineWidth = 0.6
		for (let i = 0; i < 60; i++) {
			const x = Math.random() * size
			const y = Math.random() * size
			const a = Math.random() * Math.PI * 2
			const l = 4 + Math.random() * 14
			g.beginPath()
			g.moveTo(x, y)
			g.quadraticCurveTo(
				x + Math.cos(a) * l * 0.5 + Math.random() * 3,
				y + Math.sin(a) * l * 0.5 + Math.random() * 3,
				x + Math.cos(a) * l,
				y + Math.sin(a) * l,
			)
			g.stroke()
		}
		return canvas
	}

	const cellAt = (x: number, y: number): number => {
		const i = Math.floor(x / cell)
		const j = Math.floor(y / cell)
		if (i < 0 || j < 0 || i >= gw || j >= gh) return -1
		return j * gw + i
	}

	// Hatching angle of a family at a cell
	const fieldAngle = (index: number, family: number): number => {
		const r = region[index]
		if (r === REGION_PANEL) return panelAngle + (family === 1 ? crossTurn : 0)
		const x = hitPos[index * 3]
		const y = hitPos[index * 3 + 1]
		const z = hitPos[index * 3 + 2]
		if (r === REGION_FLOOR) {
			const v: Vec3 = [Math.cos(floorAngle), 0, Math.sin(floorAngle)]
			const w: Vec3 = family === 1 ? [-v[2], 0, v[0]] : v
			return screenAngle(x, y, z, w)
		}
		if (style === "parallel") {
			const a = partAngles[Math.max(0, part[index] - 1)] ?? 0
			return a + (family === 1 ? crossTurn : 0)
		}
		const nrm: Vec3 = [
			normal[index * 3],
			normal[index * 3 + 1],
			normal[index * 3 + 2],
		]
		let axis = fieldAxis
		if (style === "contour") {
			axis = ortho ? fw : normalize([eye[0] - x, eye[1] - y, eye[2] - z])
		}
		let tangent = cross(nrm, axis)
		if (Math.hypot(...tangent) < 0.15) {
			tangent = cross(nrm, Math.abs(axis[0]) < 0.9 ? [1, 0, 0] : [0, 0, 1])
		}
		tangent = normalize(tangent)
		if (family === 1) tangent = cross(nrm, tangent)
		return screenAngle(x, y, z, tangent)
	}

	// Evenly spaced streamlines, layer by layer
	const hatch = (layers: Layer[]): number[][][] => {
		const lines: number[][][] = layers.map(() => [])
		const families = new Map<
			number,
			{ size: number; cols: number; rows: number; grid: number[][] }
		>()
		const gridOf = (family: number, sep: number) => {
			let g = families.get(family)
			if (!g) {
				const size = Math.max(2, sep)
				const cols = Math.ceil(width / size)
				const rows = Math.ceil(height / size)
				g = {
					size,
					cols,
					rows,
					grid: Array.from({ length: cols * rows }, () => []),
				}
				families.set(family, g)
			}
			return g
		}
		for (const layer of layers) {
			gridOf(
				layer.family,
				layers
					.filter((l) => l.family === layer.family)
					.reduce((m, l) => Math.min(m, l.sep), 99),
			)
		}
		const near = (
			g: { size: number; cols: number; rows: number; grid: number[][] },
			x: number,
			y: number,
			dist: number,
		): boolean => {
			const reach = Math.ceil(dist / g.size)
			const ci = Math.floor(x / g.size)
			const cj = Math.floor(y / g.size)
			const d2 = dist * dist
			for (let j = cj - reach; j <= cj + reach; j++) {
				if (j < 0 || j >= g.rows) continue
				for (let i = ci - reach; i <= ci + reach; i++) {
					if (i < 0 || i >= g.cols) continue
					const pts = g.grid[j * g.cols + i]
					for (let k = 0; k < pts.length; k += 2) {
						const dx = pts[k] - x
						const dy = pts[k + 1] - y
						if (dx * dx + dy * dy < d2) return true
					}
				}
			}
			return false
		}
		const commit = (
			g: { size: number; cols: number; rows: number; grid: number[][] },
			pts: number[],
		): void => {
			for (let k = 0; k < pts.length; k += 2) {
				const ci = Math.min(
					g.cols - 1,
					Math.max(0, Math.floor(pts[k] / g.size)),
				)
				const cj = Math.min(
					g.rows - 1,
					Math.max(0, Math.floor(pts[k + 1] / g.size)),
				)
				g.grid[cj * g.cols + ci].push(pts[k], pts[k + 1])
			}
		}
		layers.forEach((layer, li) => {
			const g = gridOf(layer.family, layer.sep)
			const sep = layer.sep
			const step = Math.max(1, Math.min(sep * 0.5, 2.2))
			const seeds: number[] = []
			const spacing = sep * 0.8
			for (let y = spacing / 2; y < height; y += spacing) {
				for (let x = spacing / 2; x < width; x += spacing) {
					seeds.push(
						x + p.random(-0.4, 0.4) * spacing,
						y + p.random(-0.4, 0.4) * spacing,
					)
				}
			}
			// Shuffle the seeds in pairs
			for (let k = seeds.length / 2 - 1; k > 0; k--) {
				const r = Math.floor(p.random(k + 1))
				const ax = seeds[k * 2]
				const ay = seeds[k * 2 + 1]
				seeds[k * 2] = seeds[r * 2]
				seeds[k * 2 + 1] = seeds[r * 2 + 1]
				seeds[r * 2] = ax
				seeds[r * 2 + 1] = ay
			}
			const ok = (
				index: number,
				startRegion: number,
				threshold: number,
			): boolean =>
				index >= 0 && region[index] === startRegion && dark[index] > threshold
			for (let s = 0; s < seeds.length; s += 2) {
				const x0 = seeds[s]
				const y0 = seeds[s + 1]
				const start = cellAt(x0, y0)
				if (start < 0) continue
				const startRegion = region[start]
				if (startRegion === REGION_NONE) continue
				const threshold = layer.threshold + p.random(-0.04, 0.04)
				if (!ok(start, startRegion, threshold)) continue
				if (near(g, x0, y0, sep)) continue
				const halves: number[][] = []
				for (const sign of [1, -1]) {
					const pts: number[] = []
					let x = x0
					let y = y0
					let a = fieldAngle(start, layer.family)
					let dx = Math.cos(a) * sign
					let dy = Math.sin(a) * sign
					let prevDepth = depth[start]
					let index = start
					for (let k = 0; k < 600; k++) {
						a = fieldAngle(index, layer.family)
						let nx = Math.cos(a)
						let ny = Math.sin(a)
						if (nx * dx + ny * dy < 0) {
							nx = -nx
							ny = -ny
						}
						if (nx * dx + ny * dy < 0.55 && k > 0) break
						dx = nx
						dy = ny
						x += dx * step
						y += dy * step
						index = cellAt(x, y)
						if (!ok(index, startRegion, threshold)) break
						if (startRegion !== REGION_PANEL) {
							const dz = depth[index]
							if (Math.abs(dz - prevDepth) > 0.03 * dz) break
							prevDepth = dz
						}
						if (near(g, x, y, sep * 0.55)) break
						pts.push(x, y)
					}
					halves.push(pts)
				}
				const back = halves[1]
				const line: number[] = []
				for (let k = back.length - 2; k >= 0; k -= 2)
					line.push(back[k], back[k + 1])
				line.push(x0, y0, ...halves[0])
				if (line.length < 8) continue
				commit(g, line)
				lines[li].push(line)
			}
		})
		return lines
	}

	// Edge cells: silhouettes, depth jumps and folds of the normal, on the near side
	const findEdges = (): Uint8Array => {
		const edge = new Uint8Array(gw * gh)
		const solid = (r: number): boolean => r === REGION_OBJECT
		for (let j = 1; j < gh - 1; j++) {
			for (let i = 1; i < gw - 1; i++) {
				const a = j * gw + i
				for (const b of [a + 1, a + gw]) {
					const ra = region[a]
					const rb = region[b]
					if (solid(ra) !== solid(rb)) {
						edge[solid(ra) ? a : b] = 1
						continue
					}
					if (!solid(ra)) continue
					const c = b + (b - a)
					const z = a - (b - a)
					if (c < gw * gh && z >= 0 && solid(region[c]) && solid(region[z])) {
						const second =
							Math.abs(depth[z] - 2 * depth[a] + depth[b]) +
							Math.abs(depth[a] - 2 * depth[b] + depth[c])
						if (second > 0.025 * depth[a]) {
							edge[depth[a] < depth[b] ? a : b] = 1
							continue
						}
					}
					const n =
						normal[a * 3] * normal[b * 3] +
						normal[a * 3 + 1] * normal[b * 3 + 1] +
						normal[a * 3 + 2] * normal[b * 3 + 2]
					if (n < 0.82) edge[a] = 1
				}
			}
		}
		return edge
	}

	// Chains of edge cells, smoothed, in css pixels
	const traceEdges = (edge: Uint8Array): number[][] => {
		const chains: number[][] = []
		const seen = new Uint8Array(edge.length)
		const offsets = [
			[1, 0],
			[1, 1],
			[0, 1],
			[-1, 1],
			[-1, 0],
			[-1, -1],
			[0, -1],
			[1, -1],
		]
		for (let start = 0; start < edge.length; start++) {
			if (!edge[start] || seen[start]) continue
			const halves: number[][] = []
			for (let pass = 0; pass < 2; pass++) {
				const pts: number[] = []
				let cur = start
				let dir = pass === 0 ? -1 : -2
				seen[start] = 1
				for (;;) {
					const ci = cur % gw
					const cj = Math.floor(cur / gw)
					let best = -1
					let bestScore = -Infinity
					for (let o = 0; o < 8; o++) {
						const ni = ci + offsets[o][0]
						const nj = cj + offsets[o][1]
						if (ni < 0 || nj < 0 || ni >= gw || nj >= gh) continue
						const nIndex = nj * gw + ni
						if (!edge[nIndex] || seen[nIndex]) continue
						let score = o % 2 === 0 ? 1 : 0.8
						if (dir >= 0) {
							const turn = Math.min((o - dir + 8) % 8, (dir - o + 8) % 8)
							score -= turn * 0.5
						}
						if (score > bestScore) {
							bestScore = score
							best = o
						}
					}
					if (best < 0) break
					const ni = ci + offsets[best][0]
					const nj = cj + offsets[best][1]
					cur = nj * gw + ni
					seen[cur] = 1
					dir = best
					pts.push((ni + 0.5) * cell, (nj + 0.5) * cell)
				}
				halves.push(pts)
			}
			const back = halves[1]
			const line: number[] = []
			for (let k = back.length - 2; k >= 0; k -= 2)
				line.push(back[k], back[k + 1])
			line.push(
				((start % gw) + 0.5) * cell,
				(Math.floor(start / gw) + 0.5) * cell,
				...halves[0],
			)
			if (line.length < 8) continue
			// Smooth twice
			for (let pass = 0; pass < 3; pass++) {
				const copy = line.slice()
				for (let k = 2; k < line.length - 2; k += 2) {
					line[k] = (copy[k - 2] + copy[k] * 2 + copy[k + 2]) / 4
					line[k + 1] = (copy[k - 1] + copy[k + 1] * 2 + copy[k + 3]) / 4
				}
			}
			chains.push(line)
		}
		return chains
	}

	const strokeLines = (
		lines: number[][],
		color: Rgb,
		weight: number,
		alpha: number,
		wobble: number,
	): void => {
		context.strokeStyle = css(color, alpha)
		context.lineCap = "round"
		context.lineJoin = "round"
		for (const line of lines) {
			context.lineWidth = weight * p.random(0.75, 1.2)
			const off = p.random(1000)
			context.beginPath()
			for (let k = 0; k < line.length; k += 2) {
				const t = k * 0.01 + off
				const x = line[k] + (p.noise(t) - 0.5) * wobble
				const y = line[k + 1] + (p.noise(t + 50) - 0.5) * wobble
				if (k === 0) context.moveTo(x, y)
				else context.lineTo(x, y)
			}
			context.stroke()
		}
	}

	// Dots, denser and larger where the shade is darker, filled in batches
	const stipple = (object: Rgb, rest: Rgb, scale: number): void => {
		const radiusDot = p.random(0.7, 1.2) * scale
		const density = p.random(0.12, 0.22) / (radiusDot * radiusDot)
		const batches: [Path2D, number][] = [
			[new Path2D(), 0],
			[new Path2D(), 0],
		]
		const flush = (b: number): void => {
			context.fillStyle = css(b === 0 ? object : rest, 0.9)
			context.fill(batches[b][0])
			batches[b] = [new Path2D(), 0]
		}
		for (let index = 0; index < gw * gh; index++) {
			const r = region[index]
			if (r === REGION_NONE) continue
			const d = dark[index]
			if (d < 0.08) continue
			const expected = d ** 1.6 * density * cell * cell
			let count = Math.floor(expected)
			if (p.random(1) < expected - count) count++
			const i = index % gw
			const j = Math.floor(index / gw)
			const b = r === REGION_OBJECT ? 0 : 1
			for (let k = 0; k < count; k++) {
				const x = (i + p.random(1)) * cell
				const y = (j + p.random(1)) * cell
				const rr = radiusDot * (0.6 + 0.6 * d) * p.random(0.75, 1.25)
				batches[b][0].moveTo(x + rr, y)
				batches[b][0].arc(x, y, rr, 0, Math.PI * 2)
				batches[b][1]++
				if (batches[b][1] > 20000) flush(b)
			}
		}
		flush(0)
		flush(1)
	}

	const drawPicture = (): void => {
		const inks = chooseInks()
		const scale = height / 960
		context.save()
		context.globalCompositeOperation = "source-over"
		context.fillStyle = css(inks.paper)
		context.fillRect(0, 0, width, height)
		context.globalCompositeOperation = "multiply"

		const inkCount = p.random([1, 2, 2, 3])
		const second = inkCount >= 2 ? inks.second : inks.line
		const third = inkCount >= 3 ? inks.third : second
		// Fine engraving or bold pen
		const bold = p.random(1)
		const sep = (4.5 + bold * 6) * scale
		const weight = (0.55 + bold * 0.9) * p.random(0.85, 1.15) * scale
		const wobble = p.random(0, 1.6) * scale

		if (style === "stipple") {
			stipple(inks.line, second, scale)
		} else {
			const layers: Layer[] =
				style === "contour"
					? [
							{ family: 0, sep, threshold: 0.18 },
							{ family: 0, sep: sep / 2, threshold: 0.48 },
							{ family: 0, sep: sep / 3, threshold: 0.72 },
							{ family: 1, sep, threshold: 0.86 },
						]
					: [
							{ family: 0, sep, threshold: 0.2 },
							{ family: 0, sep: sep / 2, threshold: 0.5 },
							{ family: 1, sep, threshold: 0.64 },
							{ family: 1, sep: sep / 2, threshold: 0.84 },
						]
			const lines = hatch(layers)
			// Split by region so that the floor and panel can take the other inks
			const split = (all: number[][], wanted: number): number[][] =>
				all.filter((l) => region[cellAt(l[0], l[1])] === wanted)
			// The sculpture in the key ink, in the second ink, or crossed in both
			const inkRule = p.random(["key", "cross", "second"])
			const mainInk = inkRule === "second" ? second : inks.line
			const crossInk = inkRule === "cross" ? second : mainInk
			layers.forEach((layer, li) => {
				const ink = layer.family === 1 ? crossInk : mainInk
				strokeLines(split(lines[li], REGION_OBJECT), ink, weight, 0.85, wobble)
				strokeLines(
					split(lines[li], REGION_FLOOR),
					second,
					weight * 0.9,
					0.8,
					wobble,
				)
				strokeLines(
					split(lines[li], REGION_PANEL),
					third,
					weight * 0.9,
					0.75,
					wobble,
				)
			})
		}

		// Contours
		const chains = traceEdges(findEdges())
		strokeLines(
			chains,
			inks.line,
			p.random(1.1, 2.2) * scale,
			0.95,
			wobble * 0.5,
		)

		// Paper grain and a soft vignette
		if (!grain) grain = makeGrain()
		const pattern = context.createPattern(grain, "repeat")
		if (pattern) {
			context.globalAlpha = 0.6
			context.fillStyle = pattern
			context.fillRect(0, 0, width, height)
			context.globalAlpha = 1
		}
		const vignette = context.createRadialGradient(
			width / 2,
			height / 2,
			Math.min(width, height) * 0.35,
			width / 2,
			height / 2,
			Math.max(width, height) * 0.75,
		)
		vignette.addColorStop(0, "rgba(255, 255, 255, 0)")
		vignette.addColorStop(1, "rgba(120, 100, 80, 0.18)")
		context.fillStyle = vignette
		context.fillRect(0, 0, width, height)
		context.restore()
	}

	p.draw = (): void => {
		if (phase === "march") {
			const started = performance.now()
			if (row === 0) {
				context.fillStyle = "rgb(240, 236, 228)"
				context.fillRect(0, 0, width, height)
			}
			while (row < gh && performance.now() - started < 60) {
				for (let i = 0; i < gw; i++) marchCell(i, row)
				row++
			}
			if (row >= gh) phase = "draw"
			return
		}
		if (phase === "draw") {
			drawPicture()
			phase = "done"
			context.canvas.dataset.done = "true"
			p.noLoop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_sdfhatch",
	})
}

new p5(sketch)
