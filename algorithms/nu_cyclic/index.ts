import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// Cyclic cellular automaton. Every cell of a wrapping grid holds a state 0..N-1 and moves to
// the next state (N-1 wraps to 0) when at least T cells of its neighbourhood (Moore square
// or von Neumann diamond, radius 1 to 3) already hold that next state. From noise, the grid
// passes through debris, droplets and wave fronts before spiral cores take over; some rules
// freeze into crystal-like domains instead. Each seed picks a rule (a known one or a random
// one), the grid resolution, a start (uniform noise, quantised smooth noise, noisy patches in
// a still field, or a few planted phase singularities) and a number of steps, then freezes
// the grid and renders it: flat palette bands (crisp blocks when cells are big), a smoothed
// phase with contour lines, a relief shaded from the state as a height, or a second run's
// contour lines over the first one's bands. Simulated over frames.

type Rule = { range: number; threshold: number; states: number; moore: boolean }
type Render = "bands" | "contour" | "relief" | "blend"

// Rules known for their patterns: spirals, turbulence, maps, stripes, debris
const PRESETS: Rule[] = [
	{ range: 1, threshold: 3, states: 3, moore: true },
	{ range: 1, threshold: 3, states: 4, moore: true },
	{ range: 1, threshold: 2, states: 4, moore: true },
	{ range: 1, threshold: 1, states: 14, moore: false },
	{ range: 1, threshold: 1, states: 15, moore: false },
	{ range: 3, threshold: 5, states: 8, moore: true },
	{ range: 2, threshold: 5, states: 8, moore: true },
	{ range: 2, threshold: 10, states: 3, moore: true },
	{ range: 2, threshold: 3, states: 5, moore: false },
	{ range: 3, threshold: 4, states: 5, moore: false },
	{ range: 2, threshold: 2, states: 6, moore: false },
	{ range: 2, threshold: 5, states: 3, moore: false },
	{ range: 2, threshold: 9, states: 4, moore: true },
	{ range: 1, threshold: 1, states: 7, moore: false },
	{ range: 2, threshold: 4, states: 12, moore: true },
	{ range: 3, threshold: 9, states: 10, moore: true },
]

// Simulation time per frame, in milliseconds, and in all
const FRAME_BUDGET = 45
const TOTAL_BUDGET = 9000

class Cyclic {
	w: number
	h: number
	cur: Uint8Array
	next: Uint8Array
	rule: Rule
	dx: Int32Array
	dy: Int32Array
	succ: Uint8Array
	wrapX: Int32Array
	changes = 0
	start = ""

	constructor(w: number, h: number, rule: Rule) {
		this.w = w
		this.h = h
		this.cur = new Uint8Array(w * h)
		this.next = new Uint8Array(w * h)
		this.rule = rule
		const dx: number[] = []
		const dy: number[] = []
		const r = rule.range
		for (let j = -r; j <= r; j++) {
			for (let i = -r; i <= r; i++) {
				if (i === 0 && j === 0) continue
				if (!rule.moore && Math.abs(i) + Math.abs(j) > r) continue
				dx.push(i)
				dy.push(j)
			}
		}
		this.dx = Int32Array.from(dx)
		this.dy = Int32Array.from(dy)
		this.succ = new Uint8Array(rule.states)
		for (let s = 0; s < rule.states; s++) this.succ[s] = (s + 1) % rule.states
		// Column index of x + offset, wrapped, at wrapX[x + range + offset]
		this.wrapX = new Int32Array(w + 2 * r)
		for (let x = -r; x < w + r; x++) this.wrapX[x + r] = (x + w) % w
	}

	step(): void {
		const { w, h, cur, next, dx, dy, succ, wrapX } = this
		const r = this.rule.range
		const t = this.rule.threshold
		const count = dx.length
		const rows = new Int32Array(count)
		const cols = new Int32Array(count)
		for (let o = 0; o < count; o++) cols[o] = r + dx[o]
		let changes = 0
		for (let y = 0; y < h; y++) {
			for (let o = 0; o < count; o++) rows[o] = ((y + dy[o] + h) % h) * w
			const row = y * w
			for (let x = 0; x < w; x++) {
				const s = cur[row + x]
				const target = succ[s]
				let c = 0
				for (let o = 0; o < count; o++) {
					if (cur[rows[o] + wrapX[x + cols[o]]] === target && ++c >= t) break
				}
				if (c >= t) {
					next[row + x] = target
					changes++
				} else next[row + x] = s
			}
		}
		this.cur = next
		this.next = cur
		this.changes = changes
	}
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let sims: Cyclic[] = []
	let targets: number[] = []
	let stepsDone: number[] = []
	let active = 0
	// Simulation time spent on the run in progress
	let spent = 0
	let cell = 4
	let render: Render = "bands"
	let running = false
	let retries = 0
	let ground: Rgb = [0, 0, 0]
	let loop: Rgb[] = []
	let line: Rgb = [0, 0, 0]
	// Palette in random order, for states drawn as distinct colours
	let shuffledLoop: Rgb[] = []
	let cycles = 1
	let exponent = 1
	let levels = 1
	let preview: ImageData | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		context.canvas.dataset.done = "false"
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

	const randomRule = (): Rule => {
		if (p.random(1) < 0.7) return { ...p.random(PRESETS) }
		const range: number = p.random([1, 1, 2, 2, 3])
		const moore = p.random(1) < 0.5
		const size = moore ? (2 * range + 1) ** 2 - 1 : 2 * range * (range + 1)
		return {
			range,
			moore,
			states: p.floor(p.random(3, 21)),
			threshold: Math.max(1, Math.round(size * p.random(0.04, 0.3))),
		}
	}

	// Fills a grid with one of the starting patterns
	const seedGrid = (sim: Cyclic): void => {
		const { w, h } = sim
		const n = sim.rule.states
		const g = sim.cur
		const start = p.random(["noise", "noise", "smooth", "patches", "cores"])
		sim.start = start
		if (start === "noise") {
			for (let i = 0; i < w * h; i++) g[i] = Math.floor(p.random() * n)
		} else if (start === "smooth") {
			const det = p.random(0.004, 0.02) * (cell / 2)
			const turns = p.random(2, 7)
			const ox = p.random(1000)
			for (let y = 0; y < h; y++) {
				for (let x = 0; x < w; x++) {
					const v = p.noise(ox + x * det, y * det) * n * turns
					g[y * w + x] = Math.floor(v + p.random() * 0.8) % n
				}
			}
		} else if (start === "patches") {
			g.fill(Math.floor(p.random(n)))
			const count = p.floor(p.random(3, 25))
			for (let k = 0; k < count; k++) {
				const cx = p.random(w)
				const cy = p.random(h)
				const r = p.random(0.02, 0.12) * Math.min(w, h) + sim.rule.range * 2
				for (let y = Math.floor(cy - r); y <= cy + r; y++) {
					for (let x = Math.floor(cx - r); x <= cx + r; x++) {
						if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue
						g[((y + h) % h) * w + ((x + w) % w)] = Math.floor(p.random() * n)
					}
				}
			}
		} else {
			// Phase singularities: the state turns around each core, one way or the other
			const cores: [number, number, number][] = []
			const count = p.floor(p.random(2, 12))
			for (let k = 0; k < count; k++) {
				cores.push([
					p.random(w),
					p.random(h),
					p.random([-1, 1]) * p.random([1, 1, 2]),
				])
			}
			const twist = p.random(0, 0.08)
			for (let y = 0; y < h; y++) {
				for (let x = 0; x < w; x++) {
					let a = 0
					for (const [cx, cy, k] of cores) {
						a +=
							k * Math.atan2(y - cy, x - cx) +
							twist * Math.hypot(x - cx, y - cy)
					}
					const v = (a / (2 * Math.PI)) * n + p.random() * 0.6
					g[y * w + x] = ((Math.floor(v) % n) + n) % n
				}
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		retries = 0
		const u = p.height / 960
		render = p.random([
			"bands",
			"bands",
			"contour",
			"contour",
			"relief",
			"blend",
		])
		const first = randomRule()
		const ranges = [first.range]
		const rules = [first]
		if (render === "blend") {
			const second = randomRule()
			rules.push(second)
			ranges.push(second.range)
		}
		// Bigger cells for wide neighbourhoods, which cost more per cell
		const widest = Math.max(...ranges)
		const sizes =
			widest === 3
				? [4, 5, 6, 9]
				: widest === 2
					? [3, 3, 4, 6, 10, 14]
					: [1.5, 2, 2, 3, 4, 6, 10, 16]
		cell = p.random(sizes) * u
		if (render === "blend") cell = Math.max(cell, 2.5 * u)
		// Relief needs a few pixels per cell, or its shading turns into noise
		if (render === "relief") cell = Math.max(cell, 5 * u)
		const gw = Math.ceil(p.width / cell)
		const gh = Math.ceil(p.height / cell)
		sims = rules.map((rule) => {
			const sim = new Cyclic(gw, gh, rule)
			seedGrid(sim)
			return sim
		})
		// Steps: early debris, droplets and fronts, or late spirals and domains
		// (uniform noise only once it has organised a little)
		targets = sims.map((sim) => {
			const stage = p.random(
				sim.start === "noise"
					? ["mid", "late", "late"]
					: ["early", "mid", "mid", "late", "late", "late"],
			)
			return stage === "early"
				? p.floor(p.random(12, 50))
				: stage === "mid"
					? p.floor(p.random(60, 300))
					: p.floor(p.random(300, 1500))
		})
		stepsDone = rules.map(() => 0)
		active = 0
		spent = 0

		// Colour roles: the ground and a cyclic loop through the palette
		const rgb = paletteToRgb(p, colors)
		const sorted = [...rgb].sort((a, b) => luminance(a) - luminance(b))
		const dark = p.random(1) < 0.65
		ground = dark ? sorted[0] : sorted[sorted.length - 1]
		line = dark ? sorted[sorted.length - 1] : sorted[0]
		// Palette order: as given, or dark to light and back so that blends stay smooth
		loop =
			p.random(1) < 0.4 ? rgb : [...sorted, ...sorted.slice(1, -1).reverse()]
		if (loop.length < 2) loop = [ground, line]
		// Rotated so that state 0 lands on a random colour
		const turn = p.floor(p.random(loop.length))
		loop = [...loop.slice(turn), ...loop.slice(0, turn)]
		shuffledLoop = p.shuffle([...rgb])
		cycles = p.random([1, 1, 2])
		exponent = p.random([1, 1.5, 2.5])
		levels = p.random([1, 2, 3])
		if (render === "contour" && p.random(1) < 0.5) {
			// Contours drawn in the ground's contrast colour over bands, or in the ground colour
			line = p.random(1) < 0.5 ? ground : line
		}

		preview = new ImageData(gw, gh)
		context.canvas.dataset.done = "false"
		running = true
		p.loop()
	}

	// Colour of a state, or of a fractional phase in [0, 1)
	const colorAt = (phase: number): Rgb =>
		gradientColor(loop, phase * loop.length * cycles, exponent)

	// Colour of each state: distinct palette colours when there are few states, else the loop
	const stateTable = (n: number): Rgb[] =>
		Array.from({ length: n }, (_, s) =>
			n <= shuffledLoop.length && n > 2 ? shuffledLoop[s] : colorAt(s / n),
		)

	const drawPreview = (): void => {
		if (!preview) return
		const sim = sims[0]
		const n = sim.rule.states
		const table = stateTable(n)
		const out = preview.data
		for (let i = 0; i < sim.w * sim.h; i++) {
			const c = table[sim.cur[i]]
			out[i * 4] = c[0]
			out[i * 4 + 1] = c[1]
			out[i * 4 + 2] = c[2]
			out[i * 4 + 3] = 255
		}
		const small = new OffscreenCanvas(sim.w, sim.h)
		small.getContext("2d")?.putImageData(preview, 0, 0)
		context.save()
		context.setTransform(1, 0, 0, 1, 0, 0)
		context.imageSmoothingEnabled = false
		context.drawImage(
			small,
			0,
			0,
			sim.w * cell * p.pixelDensity(),
			sim.h * cell * p.pixelDensity(),
		)
		context.restore()
	}

	// Phase of every cell as a unit vector, blurred on the circle a few times
	const phaseField = (
		sim: Cyclic,
		passes: number,
	): [Float32Array, Float32Array] => {
		const { w, h } = sim
		const n = sim.rule.states
		let cx = new Float32Array(w * h)
		let cy = new Float32Array(w * h)
		for (let i = 0; i < w * h; i++) {
			const a = (sim.cur[i] / n) * Math.PI * 2
			cx[i] = Math.cos(a)
			cy[i] = Math.sin(a)
		}
		for (let k = 0; k < passes; k++) {
			const nx = new Float32Array(w * h)
			const ny = new Float32Array(w * h)
			for (let y = 0; y < h; y++) {
				const up = ((y + h - 1) % h) * w
				const dn = ((y + 1) % h) * w
				const row = y * w
				for (let x = 0; x < w; x++) {
					const l = (x + w - 1) % w
					const r = (x + 1) % w
					nx[row + x] =
						cx[row + x] * 0.4 +
						(cx[row + l] + cx[row + r] + cx[up + x] + cx[dn + x]) * 0.15
					ny[row + x] =
						cy[row + x] * 0.4 +
						(cy[row + l] + cy[row + r] + cy[up + x] + cy[dn + x]) * 0.15
				}
			}
			cx = nx
			cy = ny
		}
		return [cx, cy]
	}

	// Height of every cell: the state over N, blurred a few times (cliffs where it wraps)
	const heightField = (sim: Cyclic, passes: number): Float32Array => {
		const { w, h } = sim
		const n = sim.rule.states
		let f = new Float32Array(w * h)
		for (let i = 0; i < w * h; i++) f[i] = sim.cur[i] / n
		for (let k = 0; k < passes; k++) {
			const g = new Float32Array(w * h)
			for (let y = 0; y < h; y++) {
				const up = ((y + h - 1) % h) * w
				const dn = ((y + 1) % h) * w
				const row = y * w
				for (let x = 0; x < w; x++) {
					const l = (x + w - 1) % w
					const r = (x + 1) % w
					g[row + x] =
						f[row + x] * 0.4 +
						(f[row + l] + f[row + r] + f[up + x] + f[dn + x]) * 0.15
				}
			}
			f = g
		}
		return f
	}

	// Bilinear sample of a grid field at grid coordinates (cell centres at i + 0.5)
	const sample = (
		f: Float32Array,
		w: number,
		h: number,
		gx: number,
		gy: number,
	): number => {
		const fx = Math.max(0, Math.min(w - 1.001, gx - 0.5))
		const fy = Math.max(0, Math.min(h - 1.001, gy - 0.5))
		const i = Math.floor(fx)
		const j = Math.floor(fy)
		const tx = fx - i
		const ty = fy - j
		const k = j * w + i
		return (
			(f[k] * (1 - tx) + f[k + 1] * tx) * (1 - ty) +
			(f[k + w] * (1 - tx) + f[k + w + 1] * tx) * ty
		)
	}

	const drawFinal = (): void => {
		const { width, height } = context.canvas
		const image = context.createImageData(width, height)
		const out = image.data
		const sim = sims[0]
		const { w, h } = sim
		const n = sim.rule.states
		// Grid cells per device pixel
		const perPx = 1 / (cell * p.pixelDensity())
		const devCell = cell * p.pixelDensity()
		const table = stateTable(n)

		const put = (x: number, y: number, c: Rgb, grain: number): void => {
			const o = (y * width + x) * 4
			out[o] = c[0] + grain
			out[o + 1] = c[1] + grain
			out[o + 2] = c[2] + grain
			out[o + 3] = 255
		}

		if (render === "bands") {
			// Crisp cells; big ones separated by thin gaps
			const gap = devCell >= 14 ? Math.max(1, devCell * 0.06) : 0
			const bevel = devCell >= 14
			for (let y = 0; y < height; y++) {
				const gy = y * perPx
				const j = Math.min(h - 1, Math.floor(gy))
				const fy = (gy - j) * devCell
				for (let x = 0; x < width; x++) {
					const gx = x * perPx
					const i = Math.min(w - 1, Math.floor(gx))
					const fx = (gx - i) * devCell
					const grain = (Math.random() - 0.5) * 10
					if (gap > 0 && (fx < gap || fy < gap)) {
						put(x, y, ground, grain)
						continue
					}
					const c = table[sim.cur[j * w + i]]
					if (bevel) {
						// Light top-left edge, dark bottom-right edge
						const e = devCell * 0.12
						const lit =
							fx < gap + e || fy < gap + e
								? 1.12
								: fx > devCell - e || fy > devCell - e
									? 0.85
									: 1
						put(x, y, [c[0] * lit, c[1] * lit, c[2] * lit], grain)
					} else put(x, y, c, grain)
				}
			}
		} else if (render === "contour" || render === "blend") {
			const base = render === "contour" ? sim : sims[0]
			const lines = render === "contour" ? sim : sims[1]
			const smoothCells = Math.max(1, Math.round(6 / Math.max(1, cell)))
			const [ax, ay] = phaseField(
				base,
				render === "contour" ? smoothCells + 1 : 0,
			)
			const [bx, by] =
				render === "contour" ? [ax, ay] : phaseField(lines, smoothCells + 1)
			const lw =
				Math.max(1, p.pixelDensity()) * (render === "blend" ? 1.1 : 0.9)
			const steps = lines.rule.states * levels
			let prev = new Float32Array(width)
			let row = new Float32Array(width)
			for (let y = 0; y < height; y++) {
				const gy = y * perPx
				for (let x = 0; x < width; x++) {
					const gx = x * perPx
					const a = Math.atan2(
						sample(by, w, h, gx, gy),
						sample(bx, w, h, gx, gy),
					)
					row[x] = ((a / (Math.PI * 2) + 1) % 1) * steps
				}
				for (let x = 0; x < width; x++) {
					const gx = x * perPx
					let c: Rgb
					if (render === "contour") {
						c = colorAt(row[x] / steps)
					} else {
						c =
							table[
								base.cur[
									Math.min(h - 1, Math.floor(gy)) * w +
										Math.min(w - 1, Math.floor(gx))
								]
							]
					}
					// Distance to the nearest level line, in pixels, from the local slope
					const v = row[x]
					let ddx = x > 0 ? v - row[x - 1] : 0
					let ddy = y > 0 ? v - prev[x] : 0
					if (ddx > steps / 2) ddx -= steps
					if (ddx < -steps / 2) ddx += steps
					if (ddy > steps / 2) ddy -= steps
					if (ddy < -steps / 2) ddy += steps
					const slope = Math.hypot(ddx, ddy) + 1e-4
					const d = Math.abs(v - Math.round(v)) / slope
					const cover = Math.max(0, Math.min(1, lw - d + 0.5))
					const grain = (Math.random() - 0.5) * 10
					put(
						x,
						y,
						[
							c[0] + (line[0] - c[0]) * cover,
							c[1] + (line[1] - c[1]) * cover,
							c[2] + (line[2] - c[2]) * cover,
						],
						grain,
					)
				}
				const t = prev
				prev = row
				row = t
			}
		} else {
			// Relief: the state as a height, lit from the top left
			const passes = Math.max(1, Math.round(4 / Math.max(1, cell / 2)))
			const f = heightField(sim, passes)
			const [px, py] = phaseField(sim, passes)
			const depth = p.random(8, 30) / Math.max(1, devCell / 2)
			let prev = new Float32Array(width)
			let row = new Float32Array(width)
			const la = -Math.PI * 0.75
			const lx = Math.cos(la)
			const ly = Math.sin(la)
			for (let y = 0; y < height; y++) {
				const gy = y * perPx
				for (let x = 0; x < width; x++) row[x] = sample(f, w, h, x * perPx, gy)
				for (let x = 0; x < width; x++) {
					const gx = x * perPx
					const hx = x > 0 ? row[x] - row[x - 1] : 0
					const hy = y > 0 ? row[x] - prev[x] : 0
					// Normal of the height surface
					const nx = -hx * depth * 40
					const ny = -hy * depth * 40
					const len = Math.hypot(nx, ny, 1)
					const lit = Math.max(
						0,
						(nx * lx + ny * ly + 0.9) / len / Math.hypot(lx, ly, 0.9),
					)
					const a = Math.atan2(
						sample(py, w, h, gx, gy),
						sample(px, w, h, gx, gy),
					)
					const c = colorAt((a / (Math.PI * 2) + 1) % 1)
					const s = 0.35 + lit * 0.85
					const grain = (Math.random() - 0.5) * 10
					put(x, y, [c[0] * s, c[1] * s, c[2] * s], grain)
				}
				const t = prev
				prev = row
				row = t
			}
		}
		context.save()
		context.setTransform(1, 0, 0, 1, 0, 0)
		context.putImageData(image, 0, 0)
		context.restore()
	}

	// A run that ended uniform is started again with another rule
	const isDead = (sim: Cyclic, share: number): boolean => {
		const counts = new Uint32Array(sim.rule.states)
		for (let i = 0; i < sim.cur.length; i++) counts[sim.cur[i]]++
		return Math.max(...counts) > sim.cur.length * share
	}

	const restart = (index: number): void => {
		retries++
		const old = sims[index]
		const fresh = new Cyclic(old.w, old.h, randomRule())
		seedGrid(fresh)
		sims[index] = fresh
		stepsDone[index] = 0
		spent = 0
	}

	p.draw = (): void => {
		if (!running) return
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			const sim = sims[active]
			sim.step()
			stepsDone[active]++
			const frozen = sim.changes === 0
			// A run that froze at once, or into one state, is started again with another rule
			if (
				frozen &&
				(stepsDone[active] < 80 || isDead(sim, 0.96)) &&
				retries < 5
			) {
				restart(active)
				continue
			}
			const over =
				spent + performance.now() - start > TOTAL_BUDGET / sims.length
			if (frozen || over || stepsDone[active] >= targets[active]) {
				// A run that ends mostly one state is started again with another rule
				if (isDead(sim, 0.8) && retries < 5) {
					restart(active)
					continue
				}
				active++
				spent = -(performance.now() - start)
				if (active >= sims.length) break
			}
		}
		spent += performance.now() - start
		if (active >= sims.length) {
			running = false
			drawFinal()
			p.noLoop()
			context.canvas.dataset.done = "true"
		} else if (p.frameCount % 5 === 0) {
			drawPreview()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_cyclic",
	})
}

new p5(sketch)
