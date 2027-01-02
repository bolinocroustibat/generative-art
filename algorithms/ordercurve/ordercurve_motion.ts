import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	loopPhase,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Moving version of ordercurve: the same grid of bent quads. The offsets of the two simplex
// fields that warp the grid slide slowly around small circles, so the quads ripple and stretch.
// At time 0 it is the still's picture; it loops.

// Drawn in a 960 x 960 space, scaled to the canvas.
const SPACE = 960
// Radii of the circles the angle and displacement fields slide around, in noise units
const ANGLE_RADIUS = 0.15
const DISPLACEMENT_RADIUS = 0.06

type Cell = { i: number; j: number; fill: string }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let background = "#000"
	let cells: Cell[] = []
	let cw = 1
	let ch = 1
	let jStart = 0
	let iStart = 0
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0
	// Warped grid corners, (x, y) per corner, row by row
	let corners = new Float64Array(0)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const css = (c: p5.Color, alpha: number): string =>
		`rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${alpha / 255})`

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const getColor = (): p5.Color =>
			getInterpolatedColor(p, colors, p.random(colors.length))

		background = css(getColor(), 255)

		desAng = p.random(1000)
		detAng = p.random(0.0001, 0.0003) * 10
		desDes = p.random(1000)
		detDes = p.random(0.0001, 0.0003)

		cw = p.floor(p.random(12, 20) * 0.9)
		ch = p.floor(p.random(22, 40) * 0.9)
		jStart = -p.floor(ch * 0.2)
		iStart = -p.floor(cw * 0.2)
		cells = []
		for (let j = jStart; j < p.floor(ch * 1.2); j++) {
			for (let i = iStart; i < p.floor(cw * 1.2); i++) {
				const col = getColor()
				cells.push({ i, j, fill: css(col, p.random(255)) })
			}
		}
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const ax = ANGLE_RADIUS * Math.sin(phase)
		const ay = ANGLE_RADIUS * (1 - Math.cos(phase))
		const dx = DISPLACEMENT_RADIUS * (1 - Math.cos(phase))
		const dy = -DISPLACEMENT_RADIUS * Math.sin(phase)

		// Every grid corner warped once
		const ww = SPACE / cw
		const hh = SPACE / ch
		const cols = p.floor(cw * 1.2) - iStart + 1
		const rows = p.floor(ch * 1.2) - jStart + 1
		if (corners.length !== cols * rows * 2) {
			corners = new Float64Array(cols * rows * 2)
		}
		for (let r = 0; r < rows; r++) {
			const y = (r + jStart) * hh
			for (let c = 0; c < cols; c++) {
				const x = (c + iStart) * ww
				const ang = simplexNoise(
					desAng + x * detAng + ax,
					desAng + y * detAng + ay,
				)
				const des =
					simplexNoise(desDes + x * detDes + dx, desDes + y * detDes + dy) * 260
				const k = (r * cols + c) * 2
				corners[k] = x + Math.cos(ang) * des
				corners[k + 1] = y + Math.sin(ang) * des
			}
		}

		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)
		const s = p.max(p.width, p.height) / SPACE
		ctx.setTransform(s, 0, 0, s, 0, 0)

		// Each edge bends through two points halfway to its center.
		const edge = (ax0: number, ay0: number, bx: number, by: number): void => {
			const cx = (ax0 + bx) * 0.5
			const cy = (ay0 + by) * 0.5
			ctx.lineTo(ax0, ay0)
			if (Math.abs(ax0 - bx) > Math.abs(ay0 - by)) {
				ctx.lineTo((ax0 + cx) * 0.5, ay0)
				ctx.lineTo((bx + cx) * 0.5, by)
			} else {
				ctx.lineTo(ax0, (ay0 + cy) * 0.5)
				ctx.lineTo(bx, (by + cy) * 0.5)
			}
		}

		for (const cell of cells) {
			const c = cell.i - iStart
			const r = cell.j - jStart
			const k1 = (r * cols + c) * 2
			const k2 = k1 + 2
			const k4 = k1 + cols * 2
			const k3 = k4 + 2
			const x1 = corners[k1]
			const y1 = corners[k1 + 1]
			const x2 = corners[k2]
			const y2 = corners[k2 + 1]
			const x3 = corners[k3]
			const y3 = corners[k3 + 1]
			const x4 = corners[k4]
			const y4 = corners[k4 + 1]
			ctx.beginPath()
			ctx.moveTo(x1, y1)
			edge(x1, y1, x2, y2)
			edge(x2, y2, x3, y3)
			edge(x3, y3, x4, y4)
			edge(x4, y4, x1, y1)
			ctx.closePath()
			ctx.fillStyle = cell.fill
			ctx.fill()
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "ordercurve/ordercurve_motion",
	})
}

new p5(sketch)
