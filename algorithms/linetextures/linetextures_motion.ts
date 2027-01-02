import p5 from "p5"
import {
	createDashRows,
	type DashRow,
	type DrawDashRows,
} from "../../helpers/dashRows.ts"
import {
	getCanvasDimensions,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of linetextures: the same rows of white dashes. Neighbouring rows slide along
// their length in opposite directions, each by its own distance, out and back once per loop
// (furthest apart halfway through). At time 0 it is the still's picture; it loops.

// Drawn in a 960 x 960 space
const DESIGN_SIZE = 960

const sketch = (p: p5) => {
	let seed: number
	let ready = false
	let angle = 0
	let drawRows: DrawDashRows = () => {}
	let slides: number[] = []

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE

		// Rows of dashes across a rotated field that covers the canvas diagonal
		const diag = p.dist(0, 0, p.width, p.height) / unit
		angle = p.random(p.TWO_PI)

		let dx = -diag * 0.5
		const sep = p.random(3, 30)
		const minLen = p.random(5, 20)
		const maxLen = minLen * p.random(1, 8)
		const b = sep * p.random(0.8, 1)
		const weight = sep * p.random(0.2, 0.9)
		const rows: DashRow[] = []
		while (dx < diag * 0.5) {
			let dy = -diag * 0.5
			const row: DashRow = {
				offset: -dx,
				weight,
				start: dy,
				end: dy,
				dashes: [],
			}
			while (dy < diag * 0.5) {
				const from = dy
				dy += p.random(minLen, maxLen)
				row.dashes.push({ from, to: dy, color: "#fff" })
				dy += b
			}
			row.end = dy
			rows.push(row)
			dx += sep
		}
		drawRows = createDashRows(rows, unit * p.pixelDensity())

		// Motion only, after all of the still's random calls: how far each row slides
		const reach = p.random(0.5, 1) * (minLen + maxLen)
		slides = rows.map(
			(_, i) => (i % 2 === 0 ? 1 : -1) * reach * p.random(0.6, 1),
		)
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		const out = (1 - Math.cos(phase)) / 2
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const d = p.pixelDensity()
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "#000"
		ctx.fillRect(0, 0, p.width * d, p.height * d)
		// Rows run across the still's angle
		drawRows(
			ctx,
			p.width * d,
			p.height * d,
			angle + p.HALF_PI,
			(i) => slides[i] * out,
		)
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "linetextures_motion",
	})
}

new p5(sketch)
