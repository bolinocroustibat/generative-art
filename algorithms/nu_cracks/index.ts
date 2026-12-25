import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"
import { SplatBuffer } from "../../helpers/sandsea.ts"

// Cracks growing across a surface. A few cracks start from random points and run in
// straight or gently curving lines; a crack stops when it meets another crack or the frame,
// and new ones branch from random points of existing cracks, perpendicular to them. Beside
// each crack, at every step, a sand painter drops a row of faint grains along the normal, up
// to a random fraction of the distance to the next crack, so every region fills with soft
// gradients bounded by cracks. Grains go into a float buffer; the cracks are drawn as vector
// lines on top at the end. Drawn over many frames.

const DENSITY = 2
const FRAME_BUDGET_MS = 40
const TIME_LIMIT_MS = 13000
const STEP = 0.5

type Crack = {
	x: number
	y: number
	angle: number
	turn: number
	id: number
	steps: number
	generation: number
	sides: number[]
	inks: Rgb[]
	gains: number[]
	path: number[]
}

type Mapping = "random" | "generation" | "angle" | "field" | "mono"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let buffer: SplatBuffer | null = null

	let W = 1
	let H = 1
	let u = 1
	let gw = 1
	let gh = 1
	let grid = new Int32Array(0)
	let gridStep = new Int32Array(0)

	// Branch points: position and crack direction, recorded along every crack
	let bx: number[] = []
	let by: number[] = []
	let ba: number[] = []
	let bg: number[] = []

	let active: Crack[] = []
	let finished: Crack[] = []
	let nextId = 0
	let spawned = 0
	let startTime = 0
	let running = false

	// Parameters
	let curved = false
	let curvature = 0
	let angleSet: "any" | "orthogonal" | "tri" = "any"
	let baseAngle = 0
	let deviation = 0
	let maxCracks = 300
	let concurrency = 30
	let reach = 300
	let grainDensity = 0.5
	let grainAlpha = 0.05
	let grainShape: "fade" | "even" | "edge" | "solid" = "fade"
	let gainWalk = 0.05
	let meander = false
	let bothSides = false
	let mapping: Mapping = "random"
	let fieldScale = 0.002
	let fieldOffset = 0
	let lineWeight = 1
	let lineInk: Rgb = [0, 0, 0]
	let lineAlpha = 1
	let ground: Rgb = [255, 255, 255]
	let inks: Rgb[] = []
	let frameBranches = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(DENSITY)
		context = p.drawingContext as CanvasRenderingContext2D
		context.canvas.dataset.done = "false"
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const css = (c: Rgb, a: number): string =>
		`rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`

	const snap = (a: number): number => {
		if (angleSet === "any") return a
		const unit = angleSet === "orthogonal" ? Math.PI / 2 : Math.PI / 3
		return baseAngle + Math.round((a - baseAngle) / unit) * unit
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		W = p.width
		H = p.height
		u = Math.min(W, H) / 960
		gw = Math.ceil(W)
		gh = Math.ceil(H)
		grid = new Int32Array(gw * gh).fill(-1)
		gridStep = new Int32Array(gw * gh)
		bx = []
		by = []
		ba = []
		bg = []
		active = []
		finished = []
		nextId = 0
		spawned = 0

		// Colors
		const rgb = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		if (rgb.length === 0) rgb.push([30, 30, 34], [240, 236, 228])
		if (rgb.length === 1)
			rgb.push(luminance(rgb[0]) > 128 ? [30, 30, 34] : [240, 236, 228])
		// Ground: the lightest color, the darkest, or a middle one
		const groundRoll = p.random(1)
		const dark = groundRoll < 0.28
		const middle = !dark && rgb.length > 3 && groundRoll > 0.82
		ground = dark
			? rgb[0]
			: middle
				? rgb[1 + p.floor(p.random(rgb.length - 2))]
				: rgb[rgb.length - 1]
		const groundLum = luminance(ground)
		const contrast = dark ? 70 : middle ? 45 : 35
		inks = rgb.filter(
			(c) => c !== ground && Math.abs(luminance(c) - groundLum) > contrast,
		)
		if (inks.length === 0)
			inks = [groundLum < 128 ? rgb[rgb.length - 1] : rgb[0]]
		inks = p.shuffle(inks)
		mapping = p.random([
			"random",
			"random",
			"generation",
			"angle",
			"field",
			"field",
			"mono",
		])
		if (mapping === "mono") inks = [inks[0]]
		fieldScale = p.random(0.0008, 0.003) / u
		fieldOffset = p.random(1000)

		const lineStyle = p.random(["ink", "ink", "ink", "ghost", "fine"])
		lineInk = groundLum < 110 ? rgb[rgb.length - 1] : rgb[0]
		if (lineStyle === "fine" && inks.length > 1) lineInk = inks[inks.length - 1]
		lineWeight =
			(lineStyle === "fine" ? p.random(0.4, 0.8) : p.random(0.6, 2.2)) * u
		lineAlpha = lineStyle === "ghost" ? p.random(0, 0.25) : p.random(0.75, 1)

		// Structure
		curved = p.random(1) < 0.4
		curvature = curved ? p.random(1 / 900, 1 / 120) / u : 0
		meander = curved && p.random(1) < 0.4
		angleSet = curved
			? "any"
			: p.random(["any", "any", "orthogonal", "orthogonal", "tri"])
		baseAngle = p.random([0, 0, p.random(Math.PI)])
		deviation = angleSet === "any" ? p.random([0, 0.03, 0.08, 0.2]) : 0
		const area = (W * H) / (1500 * 960 * u * u)
		maxCracks = Math.round(
			p.random([40, 120, 250, 500, 900, 1600]) * area ** 0.5,
		)
		concurrency = p.floor(p.random(6, 50))
		reach = p.random([60, 140, 300, 700]) * u
		grainDensity = p.random(0.6, 1.6)
		grainShape = p.random(["fade", "fade", "fade", "even", "edge", "solid"])
		grainAlpha =
			grainShape === "solid" ? p.random(0.25, 0.5) : p.random(0.14, 0.34)
		gainWalk = p.random([0.008, 0.02, 0.05, 0.09])
		// A middle ground muddies quickly under many layers
		if (middle)
			grainAlpha *= Math.min(1, Math.max(0.45, Math.sqrt(250 / maxCracks)))
		bothSides = p.random(1) < 0.45
		frameBranches = p.random([0, 0, 0.15, 0.4])

		buffer = new SplatBuffer(p.width * DENSITY, p.height * DENSITY, 0)
		buffer.point(
			(W * DENSITY) / 2,
			(H * DENSITY) / 2,
			Math.max(W, H) * DENSITY + 4,
			ground[0],
			ground[1],
			ground[2],
			1,
			false,
		)
		const grainAmount = p.random([0, 4, 8])
		if (grainAmount > 0) {
			// Paper tooth: one faint speck per few device pixels
			const specks = (W * H * DENSITY * DENSITY) / 6
			for (let i = 0; i < specks; i++) {
				const v = p.random(-1, 1) * grainAmount
				buffer.point(
					p.random(W * DENSITY),
					p.random(H * DENSITY),
					1,
					ground[0] + v,
					ground[1] + v,
					ground[2] + v,
					1,
					false,
				)
			}
		}

		// Seed cracks: a burst from one point, or a few cracks running both ways
		if (p.random(1) < 0.25) {
			const x = p.random(0.25, 0.75) * W
			const y = p.random(0.25, 0.75) * H
			const rays = p.floor(p.random(5, 16))
			const a0 = p.random(p.TWO_PI)
			for (let i = 0; i < rays; i++)
				startCrack(
					x,
					y,
					snap(a0 + (i / rays) * p.TWO_PI + p.random(-0.15, 0.15)),
					0,
				)
		}
		const seeds = p.floor(p.random(1, 7))
		for (let i = 0; i < seeds; i++) {
			const x = p.random(0.1, 0.9) * W
			const y = p.random(0.1, 0.9) * H
			const a = snap(p.random(p.TWO_PI))
			startCrack(x, y, a, 0)
			startCrack(x, y, a + Math.PI, 0)
		}

		startTime = performance.now()
		running = true
		context.canvas.dataset.done = "false"
		p.loop()
	}

	const inkFor = (
		x: number,
		y: number,
		angle: number,
		generation: number,
	): Rgb => {
		const n = inks.length
		if (mapping === "generation") return inks[generation % n]
		if (mapping === "angle") {
			const a = (((angle % Math.PI) + Math.PI) % Math.PI) / Math.PI
			return gradientColor(inks, a * n, 1.5)
		}
		if (mapping === "field") {
			const v = simplexNoise(
				fieldOffset + x * fieldScale,
				fieldOffset + y * fieldScale,
				0,
			)
			return gradientColor(inks, (v * 0.5 + 0.5) * n * 1.3 + 0.001, 1.5)
		}
		return inks[p.floor(p.random(n))]
	}

	const startCrack = (
		x: number,
		y: number,
		angle: number,
		generation: number,
	): void => {
		const turn = curved ? p.random([-1, 1]) * curvature * p.random(0.3, 1) : 0
		const sides = bothSides ? [1, -1] : [p.random([1, -1])]
		const first = inkFor(x, y, angle, generation)
		let second = inkFor(x, y, angle + Math.PI / 2, generation + 1)
		if (inks.length > 1 && second === first)
			second = inks[(inks.indexOf(first) + 1) % inks.length]
		active.push({
			x,
			y,
			angle,
			turn,
			id: nextId++,
			steps: 0,
			generation,
			sides,
			inks: [first, second],
			gains: sides.map(() => p.random(0.2, 1)),
			path: [x, y],
		})
		spawned++
	}

	// A new crack from a random point of an existing crack (or of the frame), across it
	const branch = (): void => {
		let x: number
		let y: number
		let a: number
		let generation = 1
		if (bx.length === 0 || p.random(1) < frameBranches) {
			const side = p.floor(p.random(4))
			const t = p.random(0.05, 0.95)
			if (side === 0) [x, y, a] = [t * W, 0.5, Math.PI / 2]
			else if (side === 1) [x, y, a] = [W - 0.5, t * H, Math.PI]
			else if (side === 2) [x, y, a] = [t * W, H - 0.5, -Math.PI / 2]
			else [x, y, a] = [0.5, t * H, 0]
			a = snap(a + p.random(-1, 1) * deviation)
		} else {
			const k = p.floor(p.random(bx.length))
			x = bx[k]
			y = by[k]
			generation = bg[k] + 1
			const parent = ba[k]
			if (angleSet === "tri")
				a = parent + p.random([1, 2, 4, 5]) * (Math.PI / 3)
			else
				a =
					parent +
					p.random([1, -1]) * (Math.PI / 2) +
					p.randomGaussian(0, deviation)
			a = snap(a)
		}
		startCrack(x, y, a, generation)
	}

	// Distance from (x, y) along (nx, ny) to the next crack or the frame
	const regionDepth = (
		x: number,
		y: number,
		nx: number,
		ny: number,
		id: number,
	): number => {
		for (let d = 2; d < reach; d += 1) {
			const cx = Math.floor(x + nx * d)
			const cy = Math.floor(y + ny * d)
			if (cx < 0 || cy < 0 || cx >= gw || cy >= gh) return d
			const cell = grid[cy * gw + cx]
			if (cell !== -1 && (cell !== id || d > 4)) return d
		}
		return reach
	}

	const paint = (crack: Crack): void => {
		if (!buffer) return
		const D = DENSITY
		for (let s = 0; s < crack.sides.length; s++) {
			const side = crack.sides[s]
			const nx = -Math.sin(crack.angle) * side
			const ny = Math.cos(crack.angle) * side
			const depth = regionDepth(crack.x, crack.y, nx, ny, crack.id)
			let g = crack.gains[s] + p.random(-gainWalk, gainWalk)
			g = Math.max(0.05, Math.min(1, g))
			crack.gains[s] = g
			const ink =
				mapping === "field" ? inkFor(crack.x, crack.y, 0, 0) : crack.inks[s]
			const span = depth * g
			const count = Math.min(400, Math.ceil(span * grainDensity) + 2)
			for (let i = 0; i < count; i++) {
				const f = i / (count - 1)
				const t =
					(grainShape === "fade" ? Math.sin(Math.sin(f * 1.1)) / 0.9 : f) * span
				let a = grainAlpha
				if (grainShape === "fade") a *= 1 - f
				else if (grainShape === "solid") a *= f < 0.85 ? 1 : (1 - f) / 0.15
				else if (grainShape === "edge") a *= 0.25 + f * f
				const jx = p.random(-0.5, 0.5) * STEP
				const gxp = crack.x + nx * t + Math.cos(crack.angle) * jx
				const gyp = crack.y + ny * t + Math.sin(crack.angle) * jx
				buffer.point(gxp * D, gyp * D, D, ink[0], ink[1], ink[2], a, false)
			}
		}
	}

	const mark = (cx: number, cy: number, id: number, step: number): void => {
		if (cx < 0 || cy < 0 || cx >= gw || cy >= gh) return
		const k = cy * gw + cx
		if (grid[k] === -1) {
			grid[k] = id
			gridStep[k] = step
		}
	}

	// One step of a crack; false when it stops
	const advance = (crack: Crack): boolean => {
		if (meander) {
			// The bend follows a slow noise field, so curves change direction
			const n = simplexNoise(
				fieldOffset + (crack.x * 0.004) / u,
				fieldOffset + (crack.y * 0.004) / u,
				crack.id * 0.1,
			)
			crack.angle += crack.turn * STEP * n * 2.5
		} else crack.angle += crack.turn * STEP
		const x = crack.x + Math.cos(crack.angle) * STEP
		const y = crack.y + Math.sin(crack.angle) * STEP
		const cx = Math.floor(x)
		const cy = Math.floor(y)
		if (cx < 0 || cy < 0 || cx >= gw || cy >= gh) return false
		const k = cy * gw + cx
		const cell = grid[k]
		if (cell !== -1 && crack.steps > 6) {
			if (cell !== crack.id) return false
			if (crack.steps - gridStep[k] > 30) return false
		}
		crack.x = x
		crack.y = y
		crack.steps++
		mark(cx, cy, crack.id, crack.steps)
		mark(cx + 1, cy, crack.id, crack.steps)
		mark(cx - 1, cy, crack.id, crack.steps)
		mark(cx, cy + 1, crack.id, crack.steps)
		mark(cx, cy - 1, crack.id, crack.steps)
		if (crack.steps % 6 === 0) {
			bx.push(x)
			by.push(y)
			ba.push(crack.angle)
			bg.push(crack.generation)
		}
		if (crack.steps % 8 === 0) crack.path.push(x, y)
		paint(crack)
		return true
	}

	const finish = (): void => {
		if (!buffer) return
		buffer.flush(context)
		if (lineAlpha > 0.01) {
			context.strokeStyle = css(lineInk, lineAlpha)
			context.lineWidth = lineWeight
			context.lineCap = "round"
			context.lineJoin = "round"
			for (const crack of finished) {
				const path = crack.path
				if (path.length < 4) continue
				context.beginPath()
				context.moveTo(path[0], path[1])
				for (let i = 2; i < path.length; i += 2)
					context.lineTo(path[i], path[i + 1])
				context.stroke()
			}
		}
		running = false
		p.noLoop()
		context.canvas.dataset.done = "true"
	}

	p.draw = (): void => {
		if (!running || !buffer) return
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET_MS) {
			for (let i = active.length - 1; i >= 0; i--) {
				const crack = active[i]
				if (!advance(crack)) {
					crack.path.push(crack.x, crack.y)
					finished.push(crack)
					active.splice(i, 1)
					for (let b = 0; b < 2 && spawned < maxCracks; b++) branch()
				}
			}
			while (active.length < concurrency && spawned < maxCracks) branch()
			if (active.length === 0) break
		}
		buffer.flush(context)
		if (active.length === 0 || performance.now() - startTime > TIME_LIMIT_MS) {
			for (const crack of active) {
				crack.path.push(crack.x, crack.y)
				finished.push(crack)
			}
			active = []
			finish()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_cracks",
	})
}

new p5(sketch)
