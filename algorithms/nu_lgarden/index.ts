import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// A garden of L-system plants on rolling hills. Each plant rewrites one of several classic
// bracketed grammars a few times, then a turtle walks the string with jittered angles and
// lengths and now and then skips a whole branch, so no two plants of a kind match. The walk
// runs twice with the same seeded generator: once to measure the plant, once to draw it at
// its height. Branches thin out with depth, leaves sit at the branch tips, and some plants
// flower. A pale sun, a distant ridge and grassy hills make the landscape; plants further
// back are smaller and fade toward the sky. One plant per frame.

type Grammar = {
	axiom: string
	rules: Record<string, string>
	angle: number
	iterations: number
	tips: number
}

const GRAMMARS: Grammar[] = [
	{
		axiom: "X",
		rules: { X: "F+[[X]-X]-F[-FX]+X", F: "FF" },
		angle: 25,
		iterations: 5,
		tips: 1,
	},
	{
		axiom: "X",
		rules: { X: "F[+X]F[-X]+X", F: "FF" },
		angle: 20,
		iterations: 6,
		tips: 1,
	},
	{
		axiom: "F",
		rules: { F: "F[+F]F[-F][F]" },
		angle: 20,
		iterations: 4,
		tips: 1,
	},
	{
		axiom: "F",
		rules: { F: "FF-[-F+F+F]+[+F-F-F]" },
		angle: 22.5,
		iterations: 4,
		tips: 1,
	},
	{
		axiom: "X",
		rules: { X: "F[+X][-X]FX", F: "FF" },
		angle: 25.7,
		iterations: 6,
		tips: 1,
	},
]

type Plant = {
	grammar: Grammar
	program: string
	match: Int32Array
	seed: number
	x: number
	y: number
	height: number
	fade: number
	leafColors: Rgb[]
	flower: Rgb | null
	skip: number
	lean: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let plants: Plant[] = []
	let next = 0
	let unit = 1
	let sky: Rgb = [255, 255, 255]
	let bark: Rgb = [0, 0, 0]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const css = (c: Rgb, a = 1): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`
	const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]

	// A small linear congruential generator, reset per plant so both walks agree
	const lcg = (start: number): (() => number) => {
		let state = start >>> 0
		return (): number => {
			state = (Math.imul(state, 1664525) + 1013904223) >>> 0
			return state / 4294967296
		}
	}

	const expand = (g: Grammar): string => {
		let s = g.axiom
		for (let i = 0; i < g.iterations; i++) {
			let out = ""
			for (const ch of s) out += g.rules[ch] ?? ch
			s = out
		}
		return s
	}

	const matchBrackets = (s: string): Int32Array => {
		const match = new Int32Array(s.length).fill(-1)
		const stack: number[] = []
		for (let i = 0; i < s.length; i++) {
			if (s[i] === "[") stack.push(i)
			else if (s[i] === "]") {
				const o = stack.pop()
				if (o !== undefined) {
					match[o] = i
					match[i] = o
				}
			}
		}
		return match
	}

	type Walk = {
		segment: (x0: number, y0: number, x1: number, y1: number, d: number) => void
		tip: (x: number, y: number, a: number, d: number, r: number) => void
	}

	// Walks the plant from (0, 0) upward with unit steps
	const walk = (plant: Plant, visit: Walk): void => {
		const rand = lcg(plant.seed)
		const s = plant.program
		const base = (plant.grammar.angle * Math.PI) / 180
		let x = 0
		let y = 0
		let a = -Math.PI / 2 + plant.lean
		let depth = 0
		let drew = false
		const stack: Array<[number, number, number, number]> = []
		for (let i = 0; i < s.length; i++) {
			const ch = s[i]
			if (ch === "F") {
				const len = 0.75 + rand() * 0.5
				// A slight upward pull keeps long branches from flopping
				a += (rand() - 0.5) * 0.08 + Math.sin(a + Math.PI / 2) * -0.015
				const nx = x + Math.cos(a) * len
				const ny = y + Math.sin(a) * len
				visit.segment(x, y, nx, ny, depth)
				x = nx
				y = ny
				drew = true
			} else if (ch === "+") {
				a += base * (0.7 + rand() * 0.6)
			} else if (ch === "-") {
				a -= base * (0.7 + rand() * 0.6)
			} else if (ch === "[") {
				if (depth >= 1 && rand() < plant.skip && plant.match[i] > i) {
					i = plant.match[i]
					continue
				}
				stack.push([x, y, a, depth])
				depth++
				drew = false
			} else if (ch === "]") {
				if (drew) visit.tip(x, y, a, depth, rand())
				const top = stack.pop()
				if (top) [x, y, a, depth] = top
				drew = false
			}
		}
		if (drew) visit.tip(x, y, a, depth, rand())
	}

	const generate = (): void => {
		p.randomSeed(seed)
		unit = p.height / 960
		const w = p.width
		const h = p.height
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		sky = sorted[sorted.length - 1]
		bark = sorted[0]
		const middle = sorted.length > 2 ? sorted.slice(1, -1) : sorted
		const horizon = mix(sky, middle[middle.length - 1], 0.35)

		// Sky
		const skyGradient = context.createLinearGradient(0, 0, 0, h)
		skyGradient.addColorStop(0, css(mix(sky, middle[middle.length - 1], 0.15)))
		skyGradient.addColorStop(0.7, css(sky))
		skyGradient.addColorStop(1, css(horizon))
		context.fillStyle = skyGradient
		context.fillRect(0, 0, w, h)

		// A pale sun and a distant ridge
		const sunColor = mix(sorted[Math.max(0, sorted.length - 2)], sky, 0.35)
		const sunX = p.random(0.15, 0.85) * w
		const sunY = p.random(0.12, 0.35) * h
		const sunR = p.random(40, 90) * unit
		const halo = context.createRadialGradient(
			sunX,
			sunY,
			sunR * 0.8,
			sunX,
			sunY,
			sunR * 4,
		)
		halo.addColorStop(0, css(sunColor, 0.35))
		halo.addColorStop(1, css(sunColor, 0))
		context.fillStyle = halo
		context.fillRect(0, 0, w, h)
		context.fillStyle = css(sunColor)
		context.beginPath()
		context.arc(sunX, sunY, sunR, 0, Math.PI * 2)
		context.fill()
		const ridgeOff = p.random(1000)
		const ridgeDet = p.random(0.002, 0.004) / unit
		context.fillStyle = css(mix(middle[0], sky, 0.78))
		context.beginPath()
		context.moveTo(0, h)
		for (let x = 0; x <= w + 8; x += 8) {
			const n =
				simplexNoise(ridgeOff + x * ridgeDet, 3) * 0.7 +
				simplexNoise(ridgeOff + x * ridgeDet * 3, 7) * 0.3
			context.lineTo(x, h * 0.6 + n * h * 0.06)
		}
		context.lineTo(w, h)
		context.closePath()
		context.fill()

		// Hills: a far one and a near one
		const hillCount = p.random(1) < 0.7 ? 2 : 1
		const hills: Array<(x: number) => number> = []
		for (let k = 0; k < hillCount; k++) {
			const off = p.random(1000)
			const level = h * (hillCount === 2 && k === 0 ? 0.68 : 0.8)
			const amp = h * p.random(0.04, 0.09)
			const det = p.random(0.0008, 0.0016) / unit
			hills.push(
				(x: number): number =>
					level +
					simplexNoise(off + x * det, off * 0.5) * amp +
					simplexNoise(off + x * det * 3, off) * amp * 0.25,
			)
		}
		const hillColor = (k: number): Rgb => {
			const ground = middle[0]
			const t = hillCount === 2 && k === 0 ? 0.55 : 0.1
			return mix(ground, sky, t)
		}
		const drawHill = (k: number): void => {
			const f = hills[k]
			const top = hillColor(k)
			const gradient = context.createLinearGradient(0, f(w / 2) - h * 0.1, 0, h)
			gradient.addColorStop(0, css(top))
			gradient.addColorStop(1, css(mix(top, bark, 0.35)))
			context.fillStyle = gradient
			context.beginPath()
			context.moveTo(0, h)
			for (let x = 0; x <= w + 8; x += 8) context.lineTo(x, f(x))
			context.lineTo(w, h)
			context.closePath()
			context.fill()
			// Grass blades along the crest
			const blade = mix(top, bark, k === hillCount - 1 ? 0.3 : 0.15)
			context.strokeStyle = css(blade, 0.8)
			context.lineCap = "round"
			const grass = Math.round(w / (3 * unit))
			for (let g = 0; g < grass; g++) {
				const gx = p.random(w)
				const gy = f(gx) + p.random(0, 6) * unit
				const len = p.random(4, 16) * unit * (k === hillCount - 1 ? 1 : 0.6)
				const ga = -Math.PI / 2 + p.random(-0.5, 0.5)
				context.lineWidth = p.random(0.6, 1.6) * unit
				context.beginPath()
				context.moveTo(gx, gy)
				context.quadraticCurveTo(
					gx + Math.cos(ga) * len * 0.5,
					gy + Math.sin(ga) * len * 0.6,
					gx + Math.cos(ga + 0.3) * len,
					gy + Math.sin(ga + 0.3) * len,
				)
				context.stroke()
			}
		}

		// Plants, back to front
		const count = p.floor(p.random(4, 8.99))
		// Spread plants over shuffled slots across the width
		const slots = Array.from({ length: count }, (_, i) => i).sort(() =>
			p.random(-1, 1),
		)
		plants = []
		const greens = middle
		for (let i = 0; i < count; i++) {
			const back = p.random(1)
			const k = hillCount === 2 && back > 0.45 ? 0 : hillCount - 1
			const far = k === 0 && hillCount === 2
			const x = (0.06 + ((slots[i] + p.random(0.15, 0.85)) / count) * 0.88) * w
			const grammar = p.random(GRAMMARS)
			const lc: Rgb[] = []
			const nl = p.floor(p.random(1, 3.99))
			for (let l = 0; l < nl; l++) lc.push(p.random(greens))
			plants.push({
				grammar,
				program: "",
				match: new Int32Array(0),
				seed: p.floor(p.random(1, 2 ** 31)),
				x,
				y: hills[k](x) + (far ? 4 : p.random(6, 40)) * unit,
				height: (far ? p.random(0.22, 0.36) : p.random(0.38, 0.62)) * h,
				fade: far ? p.random(0.4, 0.55) : p.random(0, 0.15),
				leafColors: lc,
				flower: p.random(1) < 0.45 ? p.random(sorted.slice(1)) : null,
				skip: p.random(0.03, 0.12),
				lean: p.random(-0.12, 0.12),
			})
		}
		plants.sort((a, b) => b.fade - a.fade || a.y - b.y)
		const programs = new Map<Grammar, [string, Int32Array]>()
		for (const plant of plants) {
			let entry = programs.get(plant.grammar)
			if (!entry) {
				const s = expand(plant.grammar)
				entry = [s, matchBrackets(s)]
				programs.set(plant.grammar, entry)
			}
			plant.program = entry[0]
			plant.match = entry[1]
		}

		// Far hill first, far plants, then the near hill and near plants
		drawHill(0)
		const queue: Array<() => void> = []
		const farPlants = plants.filter((pl) => pl.fade >= 0.4)
		const nearPlants = plants.filter((pl) => pl.fade < 0.4)
		if (hillCount === 2) {
			for (const pl of farPlants) queue.push(() => drawPlant(pl))
			queue.push(() => drawHill(1))
			for (const pl of nearPlants) queue.push(() => drawPlant(pl))
		} else {
			for (const pl of plants) queue.push(() => drawPlant(pl))
		}
		steps = queue
		next = 0
		context.canvas.dataset.done = "false"
		p.loop()
	}

	let steps: Array<() => void> = []

	const drawPlant = (plant: Plant): void => {
		let minX = 0
		let maxX = 0
		let minY = 0
		walk(plant, {
			segment: (_x0, _y0, x1, y1): void => {
				minX = Math.min(minX, x1)
				maxX = Math.max(maxX, x1)
				minY = Math.min(minY, y1)
			},
			tip: (): void => {},
		})
		let scale = plant.height / Math.max(1e-6, -minY)
		const maxWidth = p.width * 0.45
		if ((maxX - minX) * scale > maxWidth) scale = maxWidth / (maxX - minX)

		const fade = plant.fade
		const branch = mix(bark, sky, fade)
		const trunk = Math.max(1.2 * unit, plant.height * 0.016)
		const levels: Path2D[] = []
		const tips: Array<[number, number, number, number, number]> = []
		walk(plant, {
			segment: (x0, y0, x1, y1, d): void => {
				const level = Math.min(d, 9)
				if (!levels[level]) levels[level] = new Path2D()
				const path = levels[level]
				path.moveTo(plant.x + x0 * scale, plant.y + y0 * scale)
				path.lineTo(plant.x + x1 * scale, plant.y + y1 * scale)
			},
			tip: (x, y, a, d, r): void => {
				tips.push([plant.x + x * scale, plant.y + y * scale, a, d, r])
			},
		})
		context.lineCap = "round"
		context.lineJoin = "round"
		context.strokeStyle = css(branch)
		for (let level = 0; level < levels.length; level++) {
			const path = levels[level]
			if (!path) continue
			context.lineWidth = Math.max(0.6 * unit, trunk * 0.62 ** level)
			context.stroke(path)
		}

		// Leaves and flowers at the tips
		const leafSize = Math.max(
			2.5 * unit,
			Math.min(9 * unit, plant.height * 0.014),
		)
		const rand = lcg(plant.seed ^ 0x5bd1e995)
		for (const [x, y, a, , r] of tips) {
			if (r > plant.grammar.tips) continue
			const leaves = 1 + Math.floor(rand() * 3)
			for (let l = 0; l < leaves; l++) {
				const c = plant.leafColors[Math.floor(rand() * plant.leafColors.length)]
				const shade = mix(mix(c, bark, rand() * 0.25), sky, fade)
				const la = a + (rand() - 0.5) * 1.6
				const s = leafSize * (0.6 + rand() * 0.7)
				context.fillStyle = css(shade, 0.9)
				context.beginPath()
				context.ellipse(
					x + Math.cos(la) * s * 0.6,
					y + Math.sin(la) * s * 0.6,
					s,
					s * 0.42,
					la,
					0,
					Math.PI * 2,
				)
				context.fill()
			}
			if (plant.flower && rand() < 0.12) {
				const fc = mix(plant.flower, sky, fade)
				const fs = leafSize * (0.8 + rand() * 0.6)
				const turn = rand() * Math.PI
				context.fillStyle = css(fc)
				for (let k = 0; k < 5; k++) {
					const pa = turn + (k / 5) * Math.PI * 2
					context.beginPath()
					context.ellipse(
						x + Math.cos(pa) * fs * 0.55,
						y + Math.sin(pa) * fs * 0.55,
						fs * 0.5,
						fs * 0.3,
						pa,
						0,
						Math.PI * 2,
					)
					context.fill()
				}
				context.fillStyle = css(mix(mix(fc, bark, 0.5), sky, fade))
				context.beginPath()
				context.arc(x, y, fs * 0.25, 0, Math.PI * 2)
				context.fill()
			}
		}
	}

	p.draw = (): void => {
		if (next < steps.length) {
			steps[next]()
			next++
		}
		if (next >= steps.length) {
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_lgarden",
	})
}

new p5(sketch)
