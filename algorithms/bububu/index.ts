import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Time spent packing cells per frame, in milliseconds
const FRAME_BUDGET = 40

type Circle = { x: number; y: number; z: number }

// Buckets of circles by the squares their reach overlaps, for overlap tests
class Grid {
	size: number
	buckets = new Map<number, Circle[]>()

	constructor(size: number) {
		this.size = size
	}

	key(i: number, j: number): number {
		return (i + 32768) * 65536 + (j + 32768)
	}

	add(c: Circle, reach: number): void {
		const i0 = Math.floor((c.x - reach) / this.size)
		const i1 = Math.floor((c.x + reach) / this.size)
		const j0 = Math.floor((c.y - reach) / this.size)
		const j1 = Math.floor((c.y + reach) / this.size)
		for (let i = i0; i <= i1; i++) {
			for (let j = j0; j <= j1; j++) {
				const k = this.key(i, j)
				const bucket = this.buckets.get(k)
				if (bucket) bucket.push(c)
				else this.buckets.set(k, [c])
			}
		}
	}

	// True when a circle of size s at (x, y) gets closer than (s + z) * factor to a stored one
	hits(x: number, y: number, s: number, factor: number): boolean {
		const reach = s * factor
		const i0 = Math.floor((x - reach) / this.size)
		const i1 = Math.floor((x + reach) / this.size)
		const j0 = Math.floor((y - reach) / this.size)
		const j1 = Math.floor((y + reach) / this.size)
		for (let i = i0; i <= i1; i++) {
			for (let j = j0; j <= j1; j++) {
				const bucket = this.buckets.get(this.key(i, j))
				if (!bucket) continue
				for (const c of bucket) {
					const limit = (s + c.z) * factor
					const dx = x - c.x
					const dy = y - c.y
					if (dx * dx + dy * dy < limit * limit) return true
				}
			}
		}
		return false
	}
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let cells: Circle[] = []
	let attempts = 0
	let cursor = 0
	let unit = 1
	let span = 1
	let des = 0
	let det = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(80)

		// The Processing sketch was 960 x 960
		span = p.min(p.width, p.height)
		unit = span / 960

		des = p.random(10000)
		det = (p.random(0.01) * p.random(1)) / unit
		p.noiseDetail(1, 0.5)

		cells = []
		// 30000 tries on a 960 x 960 canvas, same density on any aspect ratio
		attempts = p.round((30000 * p.width * p.height) / (span * span))
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Cells are packed and drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (cursor >= attempts) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (cursor < attempts && performance.now() - start < FRAME_BUDGET) {
			cell()
			cursor++
		}
	}

	const cell = (): void => {
		const cx = p.width * p.random(-0.1, 1.1)
		const cy = p.height * p.random(-0.1, 1.1)
		const ss = span * p.random(0.02, 0.6)

		for (const c of cells) {
			if (p.dist(cx, cy, c.x, c.y) < (ss + c.z) * 0.5) return
		}
		cells.push({ x: cx, y: cy, z: ss })

		const points: Circle[] = []
		const grid = new Grid(p.max(ss / 40, unit * 2))
		const minSize = 0.5 * unit
		for (let i = 0; i < 100000; i++) {
			const x = cx + p.random(ss) - ss * 0.5
			const y = cy + p.random(ss) - ss * 0.5
			const s = p.random(ss) * p.random(0.8) * p.random(0.5, 1)
			if (p.dist(cx, cy, x, y) > ss * 0.5 || s < minSize) continue
			if (grid.hits(x, y, s, 0.52)) continue
			const point = { x, y, z: s }
			points.push(point)
			grid.add(point, s * 0.52)
		}

		p.noStroke()
		for (const point of points) {
			const r = point.z * 0.5
			const res = p.floor(p.max(8, (p.PI * r) / unit))
			const da = p.TWO_PI / res
			p.fill(colors[p.floor(p.random(colors.length))])
			p.beginShape()
			for (let j = 0; j < res; j++) {
				const vx = point.x + p.cos(da * j) * r
				const vy = point.y + p.sin(da * j) * r
				const a = p.noise(des + vx * det, des + vy * det) * p.TWO_PI
				const d =
					p.noise(1000 + des + vx * det, 1000 + des + vy * det) * 300 * unit
				p.vertex(vx + p.cos(a) * d, vy + p.sin(a) * d)
			}
			p.endShape(p.CLOSE)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "bububu",
	})
}

new p5(sketch)
