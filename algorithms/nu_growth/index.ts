import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// Differential growth. A few small closed loops of nodes: each node is pulled toward the
// middle of its two neighbours and pushed away from every node nearby, from its own loop or
// another, and edges that get too long split in two. The loops fold into crowded, coral-like
// outlines. Their shape is kept every few steps; when the node budget is spent, the kept
// shapes are filled from the last to the first, so the picture shows the growth rings.
// Drawn over frames: the current outlines show while growing.

type Node = { x: number; y: number }

const STEPS_PER_FRAME = 10
const SNAPSHOT_EVERY = 14
const MAX_STEPS = 1600
// Color bands across the growth rings
const BANDS = 6

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let loops: Node[][] = []
	let snapshots: Node[][][] = []
	let steps = 0
	let budget = 0
	let running = false
	// Distances, in canvas pixels
	let repel = 10
	let maxEdge = 5
	let growthDet = 0.004
	let background: Rgb = [0, 0, 0]
	let inks: Rgb[] = []
	let line: Rgb = [0, 0, 0]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const css = (c: Rgb, alpha = 1): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha})`
	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const u = p.height / 960
		repel = 11 * u * p.random(0.8, 1.4)
		maxEdge = repel * 0.5
		growthDet = p.random(0.002, 0.006) / u

		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const dark = p.random(1) < 0.5
		background = dark ? sorted[0] : sorted[sorted.length - 1]
		line = dark ? sorted[sorted.length - 1] : sorted[0]
		inks = p.shuffle(sorted.slice(1, -1))
		if (inks.length === 0) inks = [line]

		loops = []
		// Seeds spread out: each new one is the farthest of a few candidates
		const count = p.floor(p.random(5, 10) * (p.width / p.height))
		const centers: Node[] = []
		for (let k = 0; k < count; k++) {
			let best: Node = { x: 0, y: 0 }
			let record = -1
			for (let t = 0; t < 12; t++) {
				const c = {
					x: p.random(0.08, 0.92) * p.width,
					y: p.random(0.08, 0.92) * p.height,
				}
				const d = Math.min(
					Number.POSITIVE_INFINITY,
					...centers.map((o) => Math.hypot(o.x - c.x, o.y - c.y)),
				)
				if (d > record) {
					record = d
					best = c
				}
			}
			centers.push(best)
			const cx = best.x
			const cy = best.y
			const r = repel * p.random(1.5, 3)
			const n = Math.max(8, Math.round((p.TWO_PI * r) / maxEdge))
			const loop: Node[] = []
			for (let i = 0; i < n; i++) {
				const a = (i / n) * p.TWO_PI
				loop.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r })
			}
			loops.push(loop)
		}
		snapshots = []
		steps = 0
		// Enough nodes to fill a good part of the canvas
		budget = Math.round(((p.width * p.height) / (repel * maxEdge)) * 0.9)
		context.canvas.dataset.done = "false"
		running = true
		p.loop()
	}

	const step = (): void => {
		// Spatial hash of every node
		const cell = repel
		const grid = new Map<number, Node[]>()
		const cols = Math.ceil(p.width / cell) + 2
		const key = (x: number, y: number): number =>
			(Math.floor(y / cell) + 1) * cols + Math.floor(x / cell) + 1
		for (const loop of loops) {
			for (const n of loop) {
				const k = key(n.x, n.y)
				const list = grid.get(k)
				if (list) list.push(n)
				else grid.set(k, [n])
			}
		}

		// Loops may grow past the edges, where the canvas crops them
		const margin = -repel * 6
		for (const loop of loops) {
			const count = loop.length
			const moves: Node[] = []
			for (let i = 0; i < count; i++) {
				const n = loop[i]
				const a = loop[(i - 1 + count) % count]
				const b = loop[(i + 1) % count]
				// Toward the middle of the neighbours
				let fx = ((a.x + b.x) * 0.5 - n.x) * 0.35
				let fy = ((a.y + b.y) * 0.5 - n.y) * 0.35
				// Away from nearby nodes
				const gx = Math.floor(n.x / cell) + 1
				const gy = Math.floor(n.y / cell) + 1
				for (let oy = -1; oy <= 1; oy++) {
					for (let ox = -1; ox <= 1; ox++) {
						const list = grid.get((gy + oy) * cols + gx + ox)
						if (!list) continue
						for (const o of list) {
							if (o === n) continue
							const dx = n.x - o.x
							const dy = n.y - o.y
							const d2 = dx * dx + dy * dy
							if (d2 >= repel * repel || d2 === 0) continue
							const d = Math.sqrt(d2)
							const push = ((repel - d) / repel) * 0.5
							fx += (dx / d) * push * repel * 0.25
							fy += (dy / d) * push * repel * 0.25
						}
					}
				}
				moves.push({
					x: p.constrain(n.x + fx, margin, p.width - margin),
					y: p.constrain(n.y + fy, margin, p.height - margin),
				})
			}
			for (let i = 0; i < count; i++) {
				loop[i].x = moves[i].x
				loop[i].y = moves[i].y
			}
		}

		// Split long edges; noise makes some regions grow faster than others
		let total = 0
		for (const loop of loops) {
			const next: Node[] = []
			const count = loop.length
			for (let i = 0; i < count; i++) {
				const a = loop[i]
				const b = loop[(i + 1) % count]
				next.push(a)
				const d = Math.hypot(b.x - a.x, b.y - a.y)
				const rate =
					(0.15 + 0.85 * p.noise(a.x * growthDet, a.y * growthDet) ** 2) * 0.014
				if (d > maxEdge || (d > maxEdge * 0.75 && p.random(1) < rate)) {
					next.push({
						x: (a.x + b.x) * 0.5 + p.random(-0.1, 0.1),
						y: (a.y + b.y) * 0.5 + p.random(-0.1, 0.1),
					})
				}
			}
			loop.length = 0
			loop.push(...next)
			total += loop.length
		}
		steps++
		if (steps % SNAPSHOT_EVERY === 0) {
			snapshots.push(loops.map((loop) => loop.map((n) => ({ x: n.x, y: n.y }))))
		}
		if (total > budget || steps >= MAX_STEPS) running = false
	}

	const trace = (loop: Node[]): void => {
		context.beginPath()
		context.moveTo(loop[0].x, loop[0].y)
		for (let i = 1; i < loop.length; i++) context.lineTo(loop[i].x, loop[i].y)
		context.closePath()
	}

	const drawProgress = (): void => {
		context.fillStyle = css(background)
		context.fillRect(0, 0, p.width, p.height)
		context.strokeStyle = css(line)
		context.lineWidth = 1
		for (const loop of loops) {
			trace(loop)
			context.stroke()
		}
	}

	// Kept shapes from the last (largest) to the first, each loop with its own colors
	const drawFinal = (): void => {
		snapshots.push(loops)
		context.fillStyle = css(background)
		context.fillRect(0, 0, p.width, p.height)
		context.lineJoin = "round"
		const u = p.height / 960
		const offsets = loops.map(() => p.floor(p.random(inks.length)))
		const last = snapshots.length - 1
		for (let s = last; s >= 0; s--) {
			const shape = snapshots[s]
			for (let k = 0; k < shape.length; k++) {
				const band = Math.floor((s / Math.max(1, last)) * BANDS * 0.999)
				trace(shape[k])
				context.fillStyle = css(inks[(offsets[k] + band) % inks.length])
				context.fill()
				if (s === last || s % 3 === 0) {
					context.strokeStyle = css(line, s === last ? 1 : 0.3)
					context.lineWidth = (s === last ? 2 : 0.7) * u
					context.stroke()
				}
			}
		}
	}

	p.draw = (): void => {
		if (!running) return
		for (let i = 0; i < STEPS_PER_FRAME && running; i++) step()
		if (running) {
			drawProgress()
			return
		}
		drawFinal()
		p.noLoop()
		context.canvas.dataset.done = "true"
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_growth",
	})
}

new p5(sketch)
