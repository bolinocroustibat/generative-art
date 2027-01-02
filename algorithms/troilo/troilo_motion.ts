import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { cornerShapePath, pickCorner } from "../../helpers/troil.ts"

// Moving version of troilo: the same grid of cells filled with nested quarter discs or
// rectangles. In each cell the nested shapes grow and shrink together, at their own pace, so the
// layers pulse; the outer ones stay in their cells. At time 0 it is the still's picture; it loops.

// How far the sizes swing: a size v becomes v^(2^(SWING·d)), with d from -1 to 1
const SWING = 1

type Shape = { corner: number; color: string; v: number }
type Cell = {
	xx: number
	yy: number
	fill: string | null
	rnd: number
	shapes: Shape[]
	offset: number
}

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

	const getColor = (value: number): string => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = p.color(colors[Math.floor(v) % n])
		const c2 = p.color(colors[Math.floor(v + 1) % n])
		const c = p.lerpColor(c1, c2, (v % 1) ** 0.6)
		return `rgb(${p.red(c)},${p.green(c)},${p.blue(c)})`
	}

	// A grid of cells filled with nested quarter discs or rectangles
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = rcol()
		const cc = Math.trunc(p.random(4, 12 * p.random(1)))
		sw = p.width / (cc + 1)
		sh = p.height / (cc + 1)
		const div = 20
		cells = []
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				const xx = (i + 0.5) * sw
				const yy = (j + 0.5) * sh
				const color = getColor(p.random(colors.length))
				const fill = p.random(1) < 0.9 ? color : null
				const rnd = Math.trunc(p.random(2))
				const shapes: Shape[] = []
				for (let k = 0; k < div; k++) {
					const c = rcol()
					shapes.push({ corner: pickCorner(p), color: c, v: 1 - k / div })
				}
				cells.push({ xx, yy, fill, rnd, shapes, offset: 0 })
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
		for (const cell of cells) {
			if (cell.fill) {
				ctx.fillStyle = cell.fill
				ctx.fillRect(cell.xx, cell.yy, sw, sh)
			}
			const d = (Math.sin(phase + cell.offset) - Math.sin(cell.offset)) * 0.5
			const power = 2 ** (SWING * d)
			for (const s of cell.shapes) {
				cornerShapePath(
					ctx,
					cell.rnd,
					s.corner,
					cell.xx,
					cell.yy,
					sw,
					sh,
					s.v ** power,
				)
				ctx.fillStyle = s.color
				ctx.fill()
			}
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "troilo_motion",
	})
}

new p5(sketch)
