import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Desform = { x: number; y: number; s: number; m: number; dir: number }
type Point = { x: number; y: number }

// The original's palette is never used: gray squares and orange dots
const sketch = (p: p5) => {
	let seed: number
	let canvas: HTMLCanvasElement

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		canvas = (p.drawingContext as CanvasRenderingContext2D).canvas
		seed = p.floor(p.random(999999))
		generate()
	}

	// Pushes points toward (or away from) the center of each deformer
	const displaced = (desforms: Desform[], px: number, py: number): Point => {
		let mx = 0
		let my = 0
		for (const f of desforms) {
			const d = Math.hypot(f.x - px, f.y - py)
			if (d > f.s) continue
			const a = Math.atan2(f.y - py, f.x - px)
			const nd = (1 - d / f.s) ** f.m * d
			mx += Math.cos(a) * nd * f.dir
			my += Math.sin(a) * nd * f.dir
		}
		return { x: px + mx, y: py + my }
	}

	const shape = (desforms: Desform[], points: Point[]): void => {
		p.beginShape()
		for (const pt of points) {
			const d = displaced(desforms, pt.x, pt.y)
			p.vertex(d.x, d.y)
		}
		p.endShape(p.CLOSE)
	}

	let desforms: Desform[] = []
	let unit = 1
	let step = 10
	let row = Number.NaN

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)
		canvas.dataset.done = "false"
		p.loop()

		// The original is 1920 x 1920: work in its units
		unit = p.min(p.width, p.height) / 1920
		const w = p.width / unit
		const h = p.height / unit

		desforms = []
		const minMod = p.random(0.5, 0.9)
		const maxMod = p.random(0.6, 0.999)
		const cd = p.floor(p.random(4, 30))
		for (let i = 0; i < cd; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const s = p.random(20, 500) * p.random(1) * 2
			const m = p.random(minMod, maxMod)
			desforms.push({ x, y, s, m, dir: p.random(1) < 0.5 ? -1 : 1 })
		}

		step = p.random(6, p.random(20, 50))
		row = -200
	}

	// One row of cells per step, over several frames
	const drawRow = (j: number): void => {
		const s = step
		const w = p.width / unit
		p.noStroke()
		// int counters with a float step, truncated like Java's i += s
		for (let i = -200; i <= w + 200; i = Math.trunc(i + s)) {
			p.fill(p.min(255, 256 * p.pow(p.random(1), p.random(1))))
			const rect: Point[] = []
			const rr = s * 0.5
			for (let k = 0; k < 4; k++) {
				const ang = (p.TWO_PI / 4) * k + p.PI / 4
				rect.push({ x: i + p.cos(ang) * rr, y: j + p.sin(ang) * rr })
			}
			shape(desforms, rect)

			p.fill(255, 128, 0)
			const cr = s * 0.2 * 0.5
			const res = p.max(8, p.floor(p.PI * cr * 0.5))
			const circle: Point[] = []
			for (let k = 0; k < res; k++) {
				const ang = (p.TWO_PI / res) * k
				circle.push({ x: i + p.cos(ang) * cr, y: j + p.sin(ang) * cr })
			}
			shape(desforms, circle)
		}
	}

	p.draw = (): void => {
		if (Number.isNaN(row)) return
		const h = p.height / unit
		const start = performance.now()
		p.push()
		p.scale(unit)
		while (row <= h + 200 && performance.now() - start < 60) {
			drawRow(row)
			row = Math.trunc(row + step)
		}
		p.pop()
		if (row > h + 200) {
			row = Number.NaN
			p.noLoop()
			canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "deformball",
	})
}

new p5(sketch)
