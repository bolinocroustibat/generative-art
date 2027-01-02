import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { cornerShapePath, pickCorner } from "../../helpers/troil.ts"

// Moving version of troil: the same grid of cells with outlined rectangles shrinking into random
// corners. In each cell the nested rectangles grow and shrink together, at their own pace, so the
// cells open and close; the outer ones stay in their cells. At time 0 it is the still's picture;
// it loops.

// How far the sizes swing: a size v becomes v^(2^(SWING·d)), with d from -1 to 1
const SWING = 1.2

type Shape = {
	xx: number
	yy: number
	corner: number
	color: string
	v: number
}
type Cell = { shapes: Shape[]; offset: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let background = ""
	let cells: Cell[] = []
	let sw = 0
	let sh = 0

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

	// A grid of cells, each with outlined rectangles shrinking into random corners
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = rcol()
		const cc = Math.trunc(p.random(4, 9 * p.random(1)))
		sw = p.width / (cc + 1)
		sh = p.height / (cc + 1)
		const div = 10
		cells = []
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				const xx = (i + 0.5) * sw
				const yy = (j + 0.5) * sh
				p.random(1)
				const shapes: Shape[] = []
				for (let k = 0; k < div; k++) {
					if (p.random(1) < 0.5) continue
					const color = rcol()
					shapes.push({ xx, yy, corner: pickCorner(p), color, v: 1 - k / div })
				}
				cells.push({ shapes, offset: 0 })
			}
		}
		// Drawn after the picture's random calls: each cell's phase
		for (const cell of cells) cell.offset = p.random(p.TWO_PI)
	}

	p.draw = (): void => {
		const phase = loopPhase(p)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.save()
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.lineWidth = 2
		ctx.strokeStyle = "#000"
		for (const cell of cells) {
			const d = (Math.sin(phase + cell.offset) - Math.sin(cell.offset)) * 0.5
			const power = 2 ** (SWING * d)
			for (const s of cell.shapes) {
				cornerShapePath(ctx, 1, s.corner, s.xx, s.yy, sw, sh, s.v ** power)
				ctx.fillStyle = s.color
				ctx.fill()
				ctx.stroke()
			}
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "troil_motion",
	})
}

new p5(sketch)
