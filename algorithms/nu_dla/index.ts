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

// Diffusion-limited aggregation. Particles wander at random on a grid until they touch the
// cluster, and stick there, linked to the particle they touched. Growth starts from a point
// (a radial crystal) or from the ground (a forest of frost). Once the particle budget is
// spent, every link is drawn as a branch whose width grows with the number of particles it
// carries, colored by its distance from the root. Grown over frames.

type Mode = "center" | "ground"

const FRAME_BUDGET_MS = 30

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let mode: Mode = "center"
	let gw = 0
	let gh = 0
	let cell = 3
	// Grid cells beyond the left and top edges: a radial crystal may grow past the canvas
	let margin = 0
	// Index of each attached particle per grid cell, -1 when empty
	let grid = new Int32Array(0)
	let px: number[] = []
	let py: number[] = []
	let parent: number[] = []
	let depth: number[] = []
	let budget = 0
	let radius = 0
	let top = 0
	let stickiness = 1
	// Share of the canvas's half diagonal the radial crystal reaches before it stops
	let reach = 0.48
	let running = false
	let paper: Rgb = [0, 0, 0]
	let inks: Rgb[] = []
	let state = 1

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
	// Fast generator for the walks, seeded with the picture
	const rand = (): number => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0
		return state / 4294967296
	}

	const attach = (x: number, y: number, from: number): void => {
		const index = px.length
		px.push(x)
		py.push(y)
		parent.push(from)
		depth.push(from < 0 ? 0 : depth[from] + 1)
		grid[y * gw + x] = index
		if (from >= 0) {
			radius = Math.max(radius, Math.hypot(x - gw / 2, y - gh / 2))
			top = Math.min(top, y)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		state = p.floor(p.random(4294967296)) >>> 0
		cell = 3.2 * (p.height / 960)
		mode = p.random(1) < 0.5 ? "center" : "ground"
		margin = mode === "center" ? Math.round(0.3 * (p.height / cell)) : 0
		gw = Math.ceil(p.width / cell) + 2 * margin
		gh = Math.ceil(p.height / cell) + 2 * margin
		grid = new Int32Array(gw * gh).fill(-1)
		px = []
		py = []
		parent = []
		depth = []
		stickiness = p.random([1, 1, 0.5, 0.25])
		reach = p.random(0.7, 1.05)
		radius = 2
		top = gh - 1

		if (mode === "center") {
			attach(Math.floor(gw / 2), Math.floor(gh / 2), -1)
			// Grows until it nears the edge; the budget is only a ceiling
			budget = Math.round(gw * gh * 0.3)
		} else {
			// A few roots along the ground
			const roots = p.floor(p.random(3, 9))
			for (let i = 0; i < roots; i++) {
				attach(Math.floor(((i + p.random(0.3, 0.7)) / roots) * gw), gh - 1, -1)
			}
			budget = Math.round(gw * gh * p.random(0.08, 0.13))
		}

		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const dark = p.random(1) < 0.5
		paper = dark ? sorted[0] : sorted[sorted.length - 1]
		inks = p.shuffle(dark ? sorted.slice(1) : sorted.slice(0, -1))
		if (inks.length === 0) inks = [dark ? [255, 255, 255] : [0, 0, 0]]

		context.fillStyle = css(paper)
		context.fillRect(0, 0, p.width, p.height)
		context.canvas.dataset.done = "false"
		running = true
		p.loop()
	}

	// Releases one walker and walks it until it sticks; false if it wandered off
	const walk = (): boolean => {
		let x: number
		let y: number
		let far: (x: number, y: number) => boolean
		if (mode === "center") {
			const a = rand() * Math.PI * 2
			const r = radius + 6
			x = Math.round(gw / 2 + Math.cos(a) * r)
			y = Math.round(gh / 2 + Math.sin(a) * r)
			const kill = (radius + 12) * 2 + 20
			far = (wx, wy) => Math.hypot(wx - gw / 2, wy - gh / 2) > kill
		} else {
			x = Math.floor(rand() * gw)
			y = Math.max(0, top - 6)
			const limit = Math.max(0, top - 30)
			far = (_, wy) => wy < limit
		}
		for (let s = 0; s < 20000; s++) {
			const d = Math.floor(rand() * 4)
			if (d === 0) x++
			else if (d === 1) x--
			else if (d === 2) y++
			else y--
			if (mode === "ground") x = (x + gw) % gw
			if (x < 1 || y < 1 || x >= gw - 1 || y >= gh - 1) {
				if (mode === "center" || y < 1) return false
				y = Math.min(y, gh - 2)
				x = Math.min(Math.max(x, 1), gw - 2)
			}
			if (far(x, y)) return false
			if (grid[y * gw + x] >= 0) continue
			// Touching the cluster?
			for (let oy = -1; oy <= 1; oy++) {
				for (let ox = -1; ox <= 1; ox++) {
					const other = grid[(y + oy) * gw + x + ox]
					if (other >= 0 && rand() < stickiness) {
						attach(x, y, other)
						segment(px.length - 1)
						return true
					}
				}
			}
		}
		return false
	}

	const toCanvas = (i: number): [number, number] => [
		(px[i] - margin + 0.5) * cell,
		(py[i] - margin + 0.5) * cell,
	]

	// Thin preview of a new link
	const segment = (i: number): void => {
		const from = parent[i]
		if (from < 0) return
		const [x1, y1] = toCanvas(from)
		const [x2, y2] = toCanvas(i)
		context.strokeStyle = css(inks[0], 0.8)
		context.lineWidth = cell * 0.4
		context.beginPath()
		context.moveTo(x1, y1)
		context.lineTo(x2, y2)
		context.stroke()
	}

	const drawFinal = (): void => {
		const n = px.length
		// Particles carried by each link: the size of its subtree
		const carried = new Float64Array(n).fill(1)
		for (let i = n - 1; i >= 0; i--) {
			if (parent[i] >= 0) carried[parent[i]] += carried[i]
		}
		let maxDepth = 1
		for (const d of depth) maxDepth = Math.max(maxDepth, d)
		context.fillStyle = css(paper)
		context.fillRect(0, 0, p.width, p.height)
		context.lineCap = "round"
		// Thickest links first, so finer ones lie on top
		const order = Array.from({ length: n }, (_, i) => i).sort(
			(a, b) => carried[b] - carried[a],
		)
		const span = inks.length
		for (const i of order) {
			const from = parent[i]
			if (from < 0) continue
			const [x1, y1] = toCanvas(from)
			const [x2, y2] = toCanvas(i)
			const c = gradientColor(inks, (depth[i] / maxDepth) * span * 0.999, 1.2)
			context.strokeStyle = css(c)
			context.lineWidth = cell * Math.min(4, 0.35 + carried[i] ** 0.38 * 0.18)
			context.beginPath()
			context.moveTo(x1, y1)
			context.lineTo(x2, y2)
			context.stroke()
		}
	}

	p.draw = (): void => {
		if (!running) return
		const start = performance.now()
		while (px.length < budget && performance.now() - start < FRAME_BUDGET_MS) {
			walk()
			// Stop when the crystal reaches the edge
			const halfDiagonal = Math.hypot(p.width, p.height) / 2 / cell
			if (mode === "center" && radius > halfDiagonal * reach) budget = 0
			if (mode === "ground" && top < 4) budget = 0
		}
		if (px.length >= budget) {
			running = false
			drawFinal()
			p.noLoop()
			context.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_dla",
	})
}

new p5(sketch)
