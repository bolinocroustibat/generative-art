import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of pecuce: the same quadtree of squares, each filled with eight nested squares
// pushed into one of its corners. The step between the nested squares swings in each square, so
// the squares breathe in toward their corner and back out, with a phase of their own. At time 0
// it is the still's picture; it loops.

// Swing of the step between nested squares, as a share of the step
const SWING = 0.18
const SUB = 8

type Quad = { x: number; y: number; s: number }

// A quad as drawn: its corner, its eight colors, and the phase of its swing
type Tile = Quad & { sel: number; fills: string[]; offset: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let background = ""
	let tiles: Tile[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = rcol()

		// Tile the canvas with squares of its shorter side, then split some of them in four
		const span = p.min(p.width, p.height)
		const quads: Quad[] = []
		for (let y = 0; y < p.height; y += span) {
			for (let x = 0; x < p.width; x += span) {
				quads.push({ x, y, s: span })
			}
		}

		const div = p.floor(p.random(10, 120))
		for (let i = 0; i < div; i++) {
			const ind = p.floor(p.random(quads.length * p.random(1)))
			const q = quads[ind]
			const ms = q.s * 0.5
			quads.push({ x: q.x, y: q.y, s: ms })
			quads.push({ x: q.x + ms, y: q.y, s: ms })
			quads.push({ x: q.x + ms, y: q.y + ms, s: ms })
			quads.push({ x: q.x, y: q.y + ms, s: ms })
			quads.splice(ind, 1)
		}

		tiles = quads.map((q) => {
			const sel = p.floor(p.random(4))
			const fills: string[] = []
			for (let j = 0; j < SUB; j++) fills.push(rcol())
			return { ...q, sel, fills, offset: 0 }
		})

		// Motion only, after the picture's random calls
		for (const t of tiles) t.offset = p.random(p.TWO_PI)
	}

	p.draw = (): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)
		for (const t of tiles) {
			const k = 1 + SWING * (Math.sin(phase + t.offset) - Math.sin(t.offset))
			const ss = (t.s / SUB) * k
			for (let j = 0; j < SUB; j++) {
				const mm = j * ss
				const side = t.s - mm
				if (side <= 0) break
				ctx.fillStyle = t.fills[j]
				if (t.sel === 0) ctx.fillRect(t.x, t.y, side, side)
				if (t.sel === 1) ctx.fillRect(t.x + mm, t.y, side, side)
				if (t.sel === 2) ctx.fillRect(t.x + mm, t.y + mm, side, side)
				if (t.sel === 3) ctx.fillRect(t.x, t.y + mm, side, side)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "pecuce_motion",
	})
}

new p5(sketch)
