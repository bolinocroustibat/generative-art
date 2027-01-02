import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of arcoscampestres: the same centered grid of pie-sliced discs. Each disc ticks
// two eighths of a turn forward, rests, then ticks the two eighths back, one way or the other; the
// ticks run across the grid as a diagonal wave. At time 0 it is the still's picture; it loops.

// Drawn in an 800 x 400 space
const BASE_W = 800
const BASE_H = 400
// Where in the loop (0 to 1) each tick starts, after the disc's own delay, and how long it lasts
const TICKS: [number, number][] = [
	[0, 1],
	[0.15, 1],
	[0.5, -1],
	[0.65, -1],
]
const TICK_LENGTH = 0.1
// The delay of the last disc of the wave
const WAVE = 0.24

type Slice = { a1: number; a2: number; color: string }
type Disc = {
	x: number
	y: number
	delay: number
	dir: number
	slices: Slice[]
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let discs: Disc[] = []
	let unit = 1
	let tt = 1
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	// A palette color, with the same random call as getRandomColor
	const pick = (): string => colors[p.floor(p.random(colors.length))]

	// The still's random calls, in the same order, stored as discs
	const build = (): void => {
		p.randomSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const w = p.width / unit
		const h = p.height / unit
		tt = BASE_H * p.random(0.8) * p.random(0.1, 1)
		const ss = BASE_H * p.random(0.1, 0.2)
		const cw = p.floor(w / (tt + ss))
		const ch = p.floor(h / (tt + ss))
		const sw = (w - (tt * cw + ss * (cw - 1))) / 2 + tt / 2
		const sh = (h - (tt * ch + ss * (ch - 1))) / 2 + tt / 2
		discs = []
		const span = Math.max(1, cw + ch - 2)
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				const mc = 8
				const a = p.floor(p.random(mc))
				let c = 0
				const slices: Slice[] = []
				while (c < mc) {
					const nc = p.floor(p.random(mc - c) + 1)
					slices.push({
						a1: ((a + c) * p.PI) / 4,
						a2: ((a + c + nc) * p.PI) / 4,
						color: pick(),
					})
					c += nc
				}
				discs.push({
					x: sw + i * (tt + ss),
					y: sh + j * (tt + ss),
					delay: (WAVE * (i + j)) / span,
					dir: 1,
					slices,
				})
			}
		}
		// Motion only, after all of the still's random calls
		for (const d of discs) d.dir = p.random(1) < 0.5 ? -1 : 1
		ready = true
	}

	// The disc's turn in eighths at loop position u (0 to 1): 0 at u = 0 and at the end
	const eighths = (u: number, delay: number): number => {
		let e = 0
		for (const [start, step] of TICKS) {
			const v = Math.min(Math.max((u - delay - start) / TICK_LENGTH, 0), 1)
			e += step * v * v * (3 - 2 * v)
		}
		return e
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const u = loopPhase(p) / p.TWO_PI
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "rgb(240,240,240)"
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.setTransform(unit, 0, 0, unit, 0, 0)
		const r = tt / 2
		for (const d of discs) {
			const turn = (d.dir * eighths(u, d.delay) * p.PI) / 4
			for (const s of d.slices) {
				ctx.fillStyle = s.color
				ctx.beginPath()
				ctx.moveTo(d.x, d.y)
				ctx.arc(d.x, d.y, r, s.a1 + turn, s.a2 + turn)
				ctx.closePath()
				ctx.fill()
			}
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "arcoscampestres/arcoscampestres_motion",
	})
}

new p5(sketch)
