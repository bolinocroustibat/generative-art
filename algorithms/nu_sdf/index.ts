import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// A raymarched sculpture. Each seed builds a scene on the CPU, from 8 to 40 signed-distance
// primitives (spheres, rounded boxes, tori, capsules, cylinders, octahedra, slabs of gyroid)
// joined by smooth unions, carved by smooth subtractions or cropped by intersections, under
// one of several layouts: a cluster, a block carved by drills, a chain along a curve, a burst
// of shards, or a small motif repeated over a grid or around an axis. Some seeds also fold the
// space in a mirror, twist it or bend it. The scene is written out as GLSL and marched in a
// fragment shader with soft shadows and ambient occlusion, shaded in flat toon bands or
// smoothly, over a gradient taken from the palette. The camera orbits at a random angle, height
// and field of view, sometimes orthographic. The picture is rendered once, in strips, on an
// offscreen WebGL canvas, then copied onto the p5 canvas.

type Vec3 = [number, number, number]
type Kind =
	"sphere" | "box" | "torus" | "capsule" | "cylinder" | "octahedron" | "gyroid"
type Op = "union" | "subtract" | "intersect"
type Prim = {
	kind: Kind
	pos: Vec3
	rot: number[]
	size: number[]
	extent: number
	op: Op
	k: number
	color: Rgb
	// Global primitives ignore the mirror and the repetition
	global: boolean
}
type Repeat =
	| { type: "none" }
	| { type: "grid"; cell: number; nx: number; ny: number }
	| { type: "polar"; count: number }
type Scene = {
	prims: Prim[]
	repeat: Repeat
	mirrorX: boolean
	mirrorZ: boolean
	twist: number
	bend: number
}

const VERTEX_SOURCE = `
attribute vec2 position;
void main() {
	gl_Position = vec4(position, 0.0, 1.0);
}
`

const GLSL_LIBRARY = `
float sdBox(vec3 p, vec3 b) {
	vec3 q = abs(p) - b;
	return length(max(q, 0.0)) + min(max(q.x, max(q.y, q.z)), 0.0);
}
float sdTorus(vec3 p, vec2 t) {
	return length(vec2(length(p.xz) - t.x, p.y)) - t.y;
}
float sdCapsule(vec3 p, float h, float r) {
	p.y -= clamp(p.y, -h, h);
	return length(p) - r;
}
float sdCylinder(vec3 p, float h, float r) {
	vec2 d = abs(vec2(length(p.xz), p.y)) - vec2(r, h);
	return min(max(d.x, d.y), 0.0) + length(max(d, 0.0));
}
float sdOctahedron(vec3 p, float s) {
	p = abs(p);
	return (p.x + p.y + p.z - s) * 0.57735027;
}
float sdGyroid(vec3 p, vec3 b, float f, float th) {
	float g = abs(dot(sin(p * f), cos(p.zxy * f))) / f * 0.5 - th;
	return max(sdBox(p, b), g);
}
float fU(float a, float b, float k) {
	float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
	return mix(b, a, h) - k * h * (1.0 - h);
}
float fS(float a, float b, float k) {
	float h = clamp(0.5 - 0.5 * (a + b) / k, 0.0, 1.0);
	return mix(a, -b, h) + k * h * (1.0 - h);
}
float fI(float a, float b, float k) {
	float h = clamp(0.5 - 0.5 * (b - a) / k, 0.0, 1.0);
	return mix(b, a, h) + k * h * (1.0 - h);
}
vec4 cU(vec4 a, vec4 b, float k) {
	float h = clamp(0.5 + 0.5 * (b.w - a.w) / k, 0.0, 1.0);
	return vec4(mix(b.rgb, a.rgb, h), mix(b.w, a.w, h) - k * h * (1.0 - h));
}
vec4 cS(vec4 a, vec4 b, float k) {
	float h = clamp(0.5 - 0.5 * (a.w + b.w) / k, 0.0, 1.0);
	return vec4(mix(a.rgb, b.rgb, h), mix(a.w, -b.w, h) + k * h * (1.0 - h));
}
vec4 cI(vec4 a, vec4 b, float k) {
	float h = clamp(0.5 - 0.5 * (b.w - a.w) / k, 0.0, 1.0);
	return vec4(mix(b.rgb, a.rgb, h), mix(b.w, a.w, h) + k * h * (1.0 - h));
}
vec2 sphereHit(vec3 ro, vec3 rd, float r) {
	float b = dot(ro, rd);
	float c = dot(ro, ro) - r * r;
	float h = b * b - c;
	if (h < 0.0) return vec2(-1.0);
	h = sqrt(h);
	return vec2(-b - h, -b + h);
}
float hash(vec2 p) {
	return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
}
`

// A GLSL float literal
const f = (x: number): string => {
	const s = x.toFixed(5)
	return s.includes(".") ? s : `${s}.0`
}
const v3 = (v: readonly number[]): string =>
	`vec3(${f(v[0])}, ${f(v[1])}, ${f(v[2])})`

const toLinear = (c: Rgb): Rgb => [
	(c[0] / 255) ** 2.2,
	(c[1] / 255) ** 2.2,
	(c[2] / 255) ** 2.2,
]
const mixRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
]
const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let glCanvas: HTMLCanvasElement
	let gl: WebGLRenderingContext
	let program: WebGLProgram | null = null
	let row = 0
	let stripRows = 8
	let rendering = false
	let measured = false
	let renderScale = 1
	let started = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		context.canvas.dataset.done = "false"
		glCanvas = document.createElement("canvas")
		const created = glCanvas.getContext("webgl", {
			antialias: false,
			preserveDrawingBuffer: true,
		})
		if (!created) throw new Error("WebGL is not available")
		gl = created
		const buffer = gl.createBuffer()
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
		gl.bufferData(
			gl.ARRAY_BUFFER,
			new Float32Array([-1, -1, 3, -1, -1, 3]),
			gl.STATIC_DRAW,
		)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// A rotation as nine numbers; aligned seeds turn only by multiples of 45 degrees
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

	const randomKind = (weights: [Kind, number][]): Kind => {
		const total = weights.reduce((sum, [, w]) => sum + w, 0)
		let r = p.random(total)
		for (const [kind, w] of weights) {
			r -= w
			if (r <= 0) return kind
		}
		return weights[0][0]
	}

	// Size parameters and bounding radius of a primitive of scale s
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
					Math.min(...b) * (p.random(1) < 0.5 ? 0.02 : p.random(0.4))
				return { size: [...b, round], extent: Math.hypot(b[0], b[1], b[2]) }
			}
			case "torus": {
				const r = s * p.random(0.1, 0.35)
				return { size: [s, r], extent: s + r }
			}
			case "capsule": {
				const h = s * p.random(0.3, 1.2)
				const r = s * p.random(0.15, 0.4)
				return { size: [h, r], extent: h + r }
			}
			case "cylinder": {
				const h = s * p.random(0.15, 1.2)
				const r = s * p.random(0.25, 0.9)
				return { size: [h, r], extent: Math.hypot(h, r) }
			}
			case "octahedron":
				return { size: [s * 1.3], extent: s * 1.3 }
			case "gyroid": {
				const b = [
					s * p.random(0.5, 1),
					s * p.random(0.5, 1),
					s * p.random(0.5, 1),
				]
				const freq = p.random(5, 11) / s
				return {
					size: [...b, freq, p.random(0.06, 0.16) / freq],
					extent: Math.hypot(b[0], b[1], b[2]),
				}
			}
		}
	}

	const primitiveDistance = (prim: Prim, q: string): string => {
		const s = prim.size
		switch (prim.kind) {
			case "sphere":
				return `length(${q}) - ${f(s[0])}`
			case "box":
				return `sdBox(${q}, ${v3([s[0] - s[3], s[1] - s[3], s[2] - s[3]])}) - ${f(s[3])}`
			case "torus":
				return `sdTorus(${q}, vec2(${f(s[0])}, ${f(s[1])}))`
			case "capsule":
				return `sdCapsule(${q}, ${f(s[0])}, ${f(s[1])})`
			case "cylinder":
				return `sdCylinder(${q}, ${f(s[0])}, ${f(s[1])})`
			case "octahedron":
				return `sdOctahedron(${q}, ${f(s[0])})`
			case "gyroid":
				return `sdGyroid(${q}, ${v3(s)}, ${f(s[3])}, ${f(s[4])})`
		}
	}

	// The scene as two GLSL functions: the distance alone, and the color with the distance
	const sceneSource = (scene: Scene): string => {
		const fold: string[] = []
		if (scene.twist !== 0) {
			fold.push(
				`{ float a = ${f(scene.twist)} * p.y; float c = cos(a); float s = sin(a); p.xz = mat2(c, -s, s, c) * p.xz; }`,
			)
		}
		if (scene.bend !== 0) {
			fold.push(
				`{ float a = ${f(scene.bend)} * p.x; float c = cos(a); float s = sin(a); p.xy = mat2(c, -s, s, c) * p.xy; }`,
			)
		}
		fold.push("vec3 r = p;")
		if (scene.mirrorX) fold.push("r.x = abs(r.x);")
		if (scene.mirrorZ) fold.push("r.z = abs(r.z);")
		const rep = scene.repeat
		if (rep.type === "grid") {
			const c = f(rep.cell)
			fold.push(
				`r.xz -= ${c} * clamp(floor(r.xz / ${c} + 0.5), -${f(rep.nx)}, ${f(rep.nx)});`,
			)
			if (rep.ny > 0) {
				fold.push(
					`r.y -= ${c} * clamp(floor(r.y / ${c} + 0.5), -${f(rep.ny)}, ${f(rep.ny)});`,
				)
			}
		} else if (rep.type === "polar") {
			const sector = f((Math.PI * 2) / rep.count)
			fold.push(
				`{ float a = atan(r.z, r.x); a = mod(a + 0.5 * ${sector}, ${sector}) - 0.5 * ${sector}; r.xz = vec2(cos(a), sin(a)) * length(r.xz); }`,
			)
		}
		const header = fold.join("\n\t")
		const distanceLines: string[] = []
		const colorLines: string[] = []
		scene.prims.forEach((prim, i) => {
			const q = `M${i} * (${prim.global ? "p" : "r"} - ${v3(prim.pos)})`
			const rot = prim.rot.map(f).join(", ")
			const decl = `mat3 M${i} = mat3(${rot});`
			const dist = primitiveDistance(prim, `(${q})`)
			const col = v3(prim.color)
			const k = f(Math.max(prim.k, 0.0005))
			// The distance alone skips a primitive whose bounding sphere is far from p
			const source = prim.global ? "p" : "r"
			const bounded =
				prim.op === "intersect"
					? `${decl} float d${i} = ${dist};`
					: `float d${i} = length(${source} - ${v3(prim.pos)}) - ${f(prim.extent)}; if (d${i} < ${f(prim.k + 0.06)}) { ${decl} d${i} = ${dist}; }`
			if (i === 0) {
				distanceLines.push(bounded, `float d = d0;`)
				colorLines.push(decl, `vec4 d = vec4(${col}, ${dist});`)
				return
			}
			const fn = { union: "U", subtract: "S", intersect: "I" }[prim.op]
			distanceLines.push(bounded, `d = f${fn}(d, d${i}, ${k});`)
			colorLines.push(decl, `d = c${fn}(d, vec4(${col}, ${dist}), ${k});`)
		})
		return `
float mapD(vec3 p) {
	${header}
	${distanceLines.join("\n\t")}
	return d;
}
vec4 mapC(vec3 p) {
	${header}
	${colorLines.join("\n\t")}
	return d;
}
`
	}

	const buildScene = (
		materials: Rgb[],
		cut: Rgb,
	): { scene: Scene; radius: number; minY: number; maxY: number } => {
		const prims: Prim[] = []
		const aligned = p.random(1) < 0.35
		const softness = p.random(1)
		const baseK =
			softness < 0.3
				? 0.004
				: softness < 0.7
					? p.random(0.03, 0.1)
					: p.random(0.12, 0.3)
		const kinds: [Kind, number][] = [
			["sphere", p.random(0.5, 3)],
			["box", p.random(0.5, 3)],
			["torus", p.random(0, 2)],
			["capsule", p.random(0, 2)],
			["cylinder", p.random(0, 2)],
			["octahedron", p.random(0, 1)],
			["gyroid", p.random(0, 1.2)],
		]
		const colorRule = p.floor(p.random(4))
		const kindIndex: Record<Kind, number> = {
			sphere: 0,
			box: 1,
			torus: 2,
			capsule: 3,
			cylinder: 0,
			octahedron: 1,
			gyroid: 2,
		}
		const add = (
			kind: Kind,
			pos: Vec3,
			s: number,
			op: Op,
			options: { rot?: number[]; global?: boolean; k?: number } = {},
		): void => {
			const { size, extent } = shape(kind, s)
			let color: Rgb
			if (op === "subtract") color = cut
			else if (colorRule === 0)
				color = materials[p.floor(p.random(materials.length))]
			else if (colorRule === 1)
				color = materials[kindIndex[kind] % materials.length]
			else if (colorRule === 2)
				color =
					materials[
						Math.min(
							materials.length - 1,
							Math.floor(
								((pos[1] + 1.2) / 2.4) * materials.length + p.random(-0.4, 0.4),
							),
						)
					] ?? materials[0]
			else color = materials[prims.length % materials.length]
			prims.push({
				kind,
				pos,
				rot: options.rot ?? rotation(aligned),
				size,
				extent,
				op,
				k: options.k ?? baseK * p.random(0.5, 1.5),
				color,
				global: options.global ?? false,
			})
		}
		const inBall = (r: number): Vec3 => {
			for (;;) {
				const v: Vec3 = [p.random(-1, 1), p.random(-1, 1), p.random(-1, 1)]
				if (v[0] ** 2 + v[1] ** 2 + v[2] ** 2 <= 1) {
					return [v[0] * r, v[1] * r, v[2] * r]
				}
			}
		}

		let repeat: Repeat = { type: "none" }
		let mirrorX = false
		let mirrorZ = false
		const layout = p.random(["cluster", "carved", "chain", "shards", "motif"])

		if (layout === "cluster") {
			const n = p.floor(p.random(8, 26))
			const spread = p.random(0.5, 1)
			const stretch: Vec3 = [
				p.random(0.6, 1.4),
				p.random(0.5, 1.4),
				p.random(0.6, 1.4),
			]
			for (let i = 0; i < n; i++) {
				const pos = inBall(spread)
				const s = p.random(0.12, 0.5) * (i < 3 ? 1.4 : 1)
				const op: Op = i > 2 && p.random(1) < 0.22 ? "subtract" : "union"
				add(
					randomKind(kinds),
					[pos[0] * stretch[0], pos[1] * stretch[1], pos[2] * stretch[2]],
					s,
					op,
				)
			}
			mirrorX = p.random(1) < 0.3
		} else if (layout === "carved") {
			const base = randomKind([
				["box", 3],
				["sphere", 2],
				["cylinder", 1.5],
				["torus", 1],
				["octahedron", 1],
				["gyroid", 0.8],
			])
			add(base, [0, 0, 0], base === "torus" ? 0.8 : 0.85, "union", {
				rot: rotation(true),
			})
			const n = p.floor(p.random(10, 36))
			const drillAligned = p.random(1) < 0.6
			for (let i = 0; i < n; i++) {
				const r = p.random(1)
				if (r < 0.45) {
					// A drill through the block
					add(
						p.random(1) < 0.6 ? "cylinder" : "box",
						inBall(0.7),
						p.random(0.06, 0.25),
						"subtract",
						{ rot: rotation(drillAligned), k: baseK * 0.5 },
					)
					const last = prims[prims.length - 1]
					if (last.kind === "cylinder") last.size[0] = 1.6
					else last.size[1] = 1.6
					last.extent = 1.7
				} else if (r < 0.75) {
					const pos = inBall(0.95)
					add(
						p.random(1) < 0.7 ? "sphere" : "box",
						pos,
						p.random(0.1, 0.35),
						"subtract",
					)
				} else {
					add(randomKind(kinds), inBall(0.9), p.random(0.08, 0.3), "union")
				}
			}
			if (p.random(1) < 0.35) {
				add("sphere", [0, 0, 0], p.random(0.85, 1.05), "intersect", {
					k: baseK,
				})
				prims[prims.length - 1].color = materials[0]
			}
			mirrorX = p.random(1) < 0.25
			mirrorZ = mirrorX && p.random(1) < 0.5
		} else if (layout === "chain") {
			const n = p.floor(p.random(10, 32))
			const fx = p.floor(p.random(1, 4))
			const fy = p.floor(p.random(1, 4))
			const fz = p.floor(p.random(1, 4))
			const ph = [p.random(6.28), p.random(6.28), p.random(6.28)]
			const amp: Vec3 = [p.random(0.5, 1), p.random(0.4, 1), p.random(0.5, 1)]
			const closed = p.random(1) < 0.5
			const span = closed ? Math.PI * 2 : p.random(2, 5)
			const base = p.random(0.12, 0.3)
			const kind = p.random(1) < 0.5 ? randomKind(kinds) : null
			for (let i = 0; i < n; i++) {
				const t = (i / n) * span
				const pos: Vec3 = [
					Math.sin(fx * t + ph[0]) * amp[0],
					Math.sin(fy * t + ph[1]) * amp[1],
					Math.sin(fz * t + ph[2]) * amp[2],
				]
				const s =
					base * (0.6 + 0.8 * Math.abs(Math.sin(t * p.random(0.5, 2) + 1)))
				add(kind ?? randomKind(kinds), pos, s, "union")
			}
			for (let i = 0; i < p.floor(p.random(0, 6)); i++) {
				add("sphere", inBall(0.9), p.random(0.1, 0.4), "subtract")
			}
		} else if (layout === "shards") {
			const n = p.floor(p.random(12, 34))
			const thin = p.random(0.02, 0.08)
			for (let i = 0; i < n; i++) {
				add("box", inBall(0.25), 1, "union", { k: baseK * 0.3 })
				const last = prims[prims.length - 1]
				const length = p.random(0.4, 1)
				const width = p.random(thin, thin * 4)
				last.size = [
					width,
					length,
					p.random(thin, 0.3),
					Math.min(width, 0.02) * 0.5,
				]
				last.extent = Math.hypot(width, length, last.size[2])
				last.color = materials[i % materials.length]
			}
			if (p.random(1) < 0.5) {
				add("sphere", [0, 0, 0], p.random(0.55, 0.85), "intersect", { k: 0.01 })
			}
			if (p.random(1) < 0.5) {
				add(randomKind(kinds), [0, 0, 0], p.random(0.15, 0.3), "union")
			}
			mirrorX = p.random(1) < 0.2
		} else {
			// A motif repeated over a grid or around the vertical axis
			const polar = p.random(1) < 0.45
			let offset: Vec3 = [0, 0, 0]
			let motifRadius = 0.48
			if (polar) {
				const count = p.floor(p.random(5, 15))
				const ring = p.random(0.6, 1.1)
				repeat = { type: "polar", count }
				motifRadius = Math.min(0.45, ring * Math.sin(Math.PI / count) * 0.95)
				offset = [ring, 0, 0]
			} else {
				repeat = {
					type: "grid",
					cell: 1,
					nx: p.floor(p.random(1, 4)),
					ny: p.random(1) < 0.3 ? p.floor(p.random(1, 3)) : 0,
				}
			}
			const n = p.floor(p.random(3, 8))
			for (let i = 0; i < n; i++) {
				const pos = inBall(motifRadius * 0.5)
				add(
					randomKind(kinds),
					[pos[0] + offset[0], pos[1] + offset[1], pos[2] + offset[2]],
					motifRadius * (polar ? p.random(0.3, 0.6) : p.random(0.5, 0.9)),
					i > 0 && p.random(1) < 0.25 ? "subtract" : "union",
				)
			}
			if (polar && p.random(1) < 0.6) {
				add(randomKind(kinds), [0, 0, 0], p.random(0.2, 0.45), "union", {
					global: true,
				})
			}
		}
		// Some subtractions come first in the list: start from a union
		const first = prims.findIndex((prim) => prim.op === "union")
		if (first > 0) prims.unshift(...prims.splice(first, 1))

		const twist =
			p.random(1) < 0.25 ? p.random(0.5, 2.2) * p.random([-1, 1]) : 0
		const bend =
			twist === 0 && p.random(1) < 0.15
				? p.random(0.3, 0.9) * p.random([-1, 1])
				: 0

		// Bounds from the origin: twists, bends, mirrors and polar repetition keep the distance
		// to the origin, the grid moves copies away from it
		let radius = 0
		let minY = Infinity
		let maxY = -Infinity
		const grid = repeat.type === "grid" ? repeat : null
		for (const prim of prims) {
			if (prim.op !== "union") continue
			const shift = grid && !prim.global ? grid.cell : 0
			const nx = grid ? grid.nx : 0
			const ny = grid ? grid.ny : 0
			const horizontal =
				Math.hypot(prim.pos[0], prim.pos[2]) + shift * nx * Math.SQRT2
			const vertical = Math.abs(prim.pos[1]) + shift * ny
			radius = Math.max(radius, Math.hypot(horizontal, vertical) + prim.extent)
			minY = Math.min(minY, prim.pos[1] - prim.extent * 0.7 - shift * ny)
			maxY = Math.max(maxY, prim.pos[1] + prim.extent * 0.7 + shift * ny)
		}
		if (twist !== 0 || bend !== 0) {
			minY = -radius * 0.8
			maxY = radius * 0.8
		}
		return {
			scene: { prims, repeat, mirrorX, mirrorZ, twist, bend },
			radius: radius + baseK + 0.05,
			minY: Math.max(minY, -radius),
			maxY: Math.min(maxY, radius),
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		context.canvas.dataset.done = "false"

		// Colors: the background is the lightest or the darkest color, the ink the opposite end,
		// and two to four of the others are the materials
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(b) - luminance(a),
		)
		if (sorted.length === 0) sorted.push([240, 236, 228], [30, 30, 30])
		if (sorted.length === 1) sorted.push([30, 30, 30])
		const lightBackground = p.random(1) < 0.65
		const background = lightBackground ? sorted[0] : sorted[sorted.length - 1]
		const ink = lightBackground ? sorted[sorted.length - 1] : sorted[0]
		let rest = sorted.filter((c) => c !== background && c !== ink)
		if (rest.length < 2) rest = sorted.filter((c) => c !== background)
		rest = p.shuffle(rest)
		const materials = rest
			.slice(0, Math.min(rest.length, p.floor(p.random(2, 5))))
			.map(toLinear)
		const cut =
			p.random(1) < 0.5 ? toLinear(ink) : toLinear(rest[rest.length - 1] ?? ink)
		const second = rest[p.floor(p.random(rest.length))] ?? ink
		const bgA = toLinear(background)
		const bgB = toLinear(mixRgb(background, second, p.random(0.12, 0.45)))
		const inkLinear = toLinear(ink)
		const highlight = toLinear(sorted[0])
		const shadowTint = lightBackground
			? toLinear(mixRgb(ink, background, 0.45))
			: mixRgb(bgA, [0, 0, 0], 0.65)

		const { scene, radius, minY, maxY } = buildScene(materials, cut)

		// Camera around the scene's middle
		const ortho = p.random(1) < 0.22
		const fov = p.random(0.35, 1.0)
		const framing = p.random(1) < 0.2 ? p.random(0.45, 0.62) : p.random(0.72, 1)
		const azimuth = p.random(Math.PI * 2)
		const elevation = p.random(-0.1, 1.15)
		const target: Vec3 = [0, (minY + maxY) * 0.5 * p.random(0.3, 1), 0]
		const distance = ortho ? radius * 4 : (radius * framing) / Math.sin(fov / 2)
		const forward: Vec3 = [
			-Math.cos(elevation) * Math.cos(azimuth),
			-Math.sin(elevation),
			-Math.cos(elevation) * Math.sin(azimuth),
		]
		const eye: Vec3 = [
			target[0] - forward[0] * distance,
			target[1] - forward[1] * distance,
			target[2] - forward[2] * distance,
		]
		const right: Vec3 = [-forward[2], 0, forward[0]]
		const rl = Math.hypot(right[0], right[2])
		right[0] /= rl
		right[2] /= rl
		const up: Vec3 = [
			right[1] * forward[2] - right[2] * forward[1],
			right[2] * forward[0] - right[0] * forward[2],
			right[0] * forward[1] - right[1] * forward[0],
		]
		const roll = p.random(1) < 0.2 ? p.random(-0.5, 0.5) : 0
		const cr = Math.cos(roll)
		const sr = Math.sin(roll)
		const r2: Vec3 = [
			right[0] * cr + up[0] * sr,
			right[1] * cr + up[1] * sr,
			right[2] * cr + up[2] * sr,
		]
		const u2: Vec3 = [
			up[0] * cr - right[0] * sr,
			up[1] * cr - right[1] * sr,
			up[2] * cr - right[2] * sr,
		]
		const focal = 0.5 / Math.tan(fov / 2)
		const orthoHeight = radius * framing * 2

		// Light from the side of the camera, high or low
		const lightAzimuth = azimuth + p.random(0.6, 2.2) * p.random([-1, 1])
		const lightElevation = p.random(0.35, 1.25)
		const light: Vec3 = [
			Math.cos(lightElevation) * Math.cos(lightAzimuth),
			Math.sin(lightElevation),
			Math.cos(lightElevation) * Math.sin(lightAzimuth),
		]

		const floor =
			p.random(1) < 0.7 && scene.repeat.type !== "polar"
				? true
				: p.random(1) < 0.5
		const floorY = minY - (p.random(1) < 0.5 ? 0.02 : p.random(0.1, 0.5))
		const toon = p.random(1) < 0.5
		const bands = p.floor(p.random(2, 5))
		const outline = toon ? p.random(1) < 0.75 : p.random(1) < 0.15
		const outlineColor = lightBackground ? inkLinear : highlight
		const outlineWidth = p.random(1.2, 3.5)
		const radial = p.random(1) < 0.4
		const softness = p.random(6, 26)
		const twisted = scene.twist !== 0 || scene.bend !== 0
		const stepScale = twisted ? 0.55 : scene.repeat.type === "polar" ? 0.8 : 0.9
		const shadowStrength = p.random(0.55, 0.85)

		const fragment = `
precision highp float;
uniform vec2 uRes;
uniform float uScale;
${GLSL_LIBRARY}
${sceneSource(scene)}
const float RB = ${f(radius)};
const vec3 L = normalize(${v3(light)});

float softShadow(vec3 ro, vec3 rd) {
	vec2 b = sphereHit(ro, rd, RB);
	if (b.y < 0.0) return 1.0;
	float t = max(b.x, 0.01) + 0.02 * hash(gl_FragCoord.xy);
	float res = 1.0;
	for (int i = 0; i < 28; i++) {
		float h = mapD(ro + rd * t);
		res = min(res, ${f(softness)} * h / t);
		t += clamp(h * ${f(stepScale)}, 0.008, 0.2);
		if (res < 0.002 || t > b.y) break;
	}
	return clamp(res, 0.0, 1.0);
}
float ambientOcclusion(vec3 pos, vec3 n) {
	float occ = 0.0;
	float sca = 1.0;
	for (int i = 0; i < 5; i++) {
		float h = 0.015 + 0.13 * float(i) / 4.0;
		occ += (h - mapD(pos + n * h)) * sca;
		sca *= 0.85;
	}
	return clamp(1.0 - 2.2 * occ, 0.0, 1.0);
}
vec3 normalAt(vec3 pos, float e) {
	vec2 k = vec2(1.0, -1.0);
	return normalize(k.xyy * mapD(pos + k.xyy * e) + k.yyx * mapD(pos + k.yyx * e) +
		k.yxy * mapD(pos + k.yxy * e) + k.xxx * mapD(pos + k.xxx * e));
}
vec3 backgroundAt(vec2 uv) {
	${
		radial
			? `return mix(${v3(bgA)}, ${v3(bgB)}, smoothstep(0.05, 0.85, length(uv)));`
			: `return mix(${v3(bgB)}, ${v3(bgA)}, smoothstep(-0.55, 0.55, uv.y));`
	}
}

void main() {
	vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;
	vec3 fw = ${v3(forward)};
	vec3 ri = ${v3(r2)};
	vec3 up = ${v3(u2)};
	${
		ortho
			? `vec3 ro = ${v3(eye)} + (uv.x * ri + uv.y * up) * ${f(orthoHeight)};
	vec3 rd = fw;
	float pix0 = ${f(orthoHeight)} / uRes.y;
	float pix1 = 0.0;`
			: `vec3 ro = ${v3(eye)};
	vec3 rd = normalize(fw * ${f(focal)} + uv.x * ri + uv.y * up);
	float pix0 = 0.0;
	float pix1 = 1.0 / (${f(focal)} * uRes.y);`
	}
	vec3 bg = backgroundAt(uv);
	vec3 col = bg;

	// The sculpture, marched inside its bounding sphere
	vec2 bs = sphereHit(ro, rd, RB);
	bool hit = false;
	float t = 0.0;
	float nearest = 1e9;
	if (bs.y > 0.0) {
		t = max(bs.x, 0.0);
		bool inside = true;
		for (int i = 0; i < 110; i++) {
			float px = pix0 + pix1 * t;
			float d = mapD(ro + rd * t);
			if (d < px * 0.6) { hit = true; break; }
			nearest = min(nearest, d / px);
			t += d * ${f(stepScale)};
			if (t > bs.y) { inside = false; break; }
		}
		if (!hit && inside) hit = true;
	}
	float tFloor = ${floor ? `rd.y < 0.0 ? (${f(floorY)} - ro.y) / rd.y : -1.0` : "-1.0"};

	if (hit && (tFloor < 0.0 || t < tFloor)) {
		vec3 pos = ro + rd * t;
		float px = pix0 + pix1 * t;
		vec3 n = normalAt(pos, max(px, 0.0006));
		vec3 mat = mapC(pos).rgb;
		float sh = softShadow(pos + n * max(0.012, px * 2.0), L);
		float ao = ambientOcclusion(pos, n);
		float dif = max(dot(n, L), 0.0);
		float spec = pow(max(dot(reflect(rd, n), L), 0.0), 36.0);
		${
			toon
				? `float lv = dif * sh * 0.8 + 0.2 * ao * (0.6 + 0.4 * n.y);
		lv = floor(lv * ${f(bands)} + 0.5) / ${f(bands)};
		vec3 dark = mix(mat * 0.4, ${v3(inkLinear)}, 0.3);
		col = mix(dark, mat, clamp(lv * 1.15, 0.0, 1.0));
		if (spec * step(0.5, sh) > 0.55) col = mix(col, ${v3(highlight)}, 0.8);
		col *= mix(0.75, 1.0, step(0.45, ao));`
				: `float fres = pow(1.0 - max(dot(n, -rd), 0.0), 3.0);
		vec3 sky = ${v3(bgA)};
		vec3 ground = ${v3(bgB)} * 0.6;
		col = mat * (1.1 * dif * sh + 0.45 * ao * mix(ground, sky, 0.5 + 0.5 * n.y));
		col += 0.25 * spec * sh + 0.18 * fres * ao * sky;`
		}
	} else if (tFloor > 0.0) {
		// The floor takes the background's color, darkened by the shadow and the occlusion
		vec3 pos = ro + rd * tFloor;
		float sh = 1.0;
		float ao = 1.0;
		if (length(pos) < RB + 2.5) sh = softShadow(pos + vec3(0.0, 0.002, 0.0), L);
		if (length(pos) < RB + 0.4) ao = ambientOcclusion(pos, vec3(0.0, 1.0, 0.0));
		float lit = ${toon ? "step(0.5, sh) * mix(0.82, 1.0, step(0.6, ao))" : "sh * mix(0.55, 1.0, ao)"};
		col = mix(${v3(shadowTint)}, bg, mix(1.0 - ${f(shadowStrength)}, 1.0, lit));
	}
	${outline ? `if (!hit && nearest < ${f(outlineWidth)} * uScale) col = ${v3(outlineColor)};` : ""}

	col = pow(max(col, 0.0), vec3(1.0 / 2.2));
	col *= 1.0 - 0.18 * dot(uv * 0.9, uv * 0.9);
	col += (hash(gl_FragCoord.xy) - 0.5) * 0.02;
	gl_FragColor = vec4(col, 1.0);
}
`
		if (program) gl.deleteProgram(program)
		program = linkProgram(gl, VERTEX_SOURCE, fragment)
		gl.useProgram(program)
		const position = gl.getAttribLocation(program, "position")
		gl.enableVertexAttribArray(position)
		gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)

		gl.enable(gl.SCISSOR_TEST)
		resize(p.pixelDensity())
		measured = false
		rendering = true
		p.loop()
	}

	// Sets the WebGL canvas to `scale` pixels per canvas unit and starts again from its bottom
	const resize = (scale: number): void => {
		if (!program) return
		renderScale = scale
		glCanvas.width = Math.round(p.width * scale)
		glCanvas.height = Math.round(p.height * scale)
		gl.viewport(0, 0, glCanvas.width, glCanvas.height)
		gl.uniform2f(
			gl.getUniformLocation(program, "uRes"),
			glCanvas.width,
			glCanvas.height,
		)
		gl.uniform1f(gl.getUniformLocation(program, "uScale"), scale)
		row = 0
		stripRows = 8
		started = performance.now()
	}

	// Strips from the bottom of the WebGL canvas, as many as fit in the frame's time budget.
	// When the first frame shows that the whole picture would take more than a few seconds (a
	// software renderer), the picture restarts at a lower resolution, scaled up when copied.
	const pixel = new Uint8Array(4)
	const TARGET_MS = 6000
	p.draw = (): void => {
		if (!rendering) return
		const start = performance.now()
		while (row < glCanvas.height && performance.now() - start < 60) {
			const before = performance.now()
			const rows = Math.min(stripRows, glCanvas.height - row)
			gl.scissor(0, row, glCanvas.width, rows)
			gl.drawArrays(gl.TRIANGLES, 0, 3)
			// Reading a pixel waits for the strip to be drawn
			gl.readPixels(0, row, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
			row += rows
			const spent = performance.now() - before
			stripRows = Math.max(
				2,
				Math.min(
					512,
					Math.round(stripRows * Math.min(2, 30 / Math.max(spent, 1))),
				),
			)
		}
		if (!measured && row < glCanvas.height) {
			measured = true
			const estimate =
				((performance.now() - started) * glCanvas.height) / Math.max(row, 1)
			if (estimate > TARGET_MS && renderScale > 1) {
				resize(Math.max(1, renderScale * Math.sqrt(TARGET_MS / estimate)))
				return
			}
		}
		context.drawImage(glCanvas, 0, 0, p.width, p.height)
		if (row >= glCanvas.height) {
			rendering = false
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_sdf",
	})
}

new p5(sketch)
