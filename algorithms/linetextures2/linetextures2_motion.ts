import p5 from "p5"
import {
	createDashRows,
	type DashRow,
	type DrawDashRows,
} from "../../helpers/dashRows.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of linetextures2: the same rows of coloured dashes, added together. Neighbouring
// rows slide along their length in opposite directions, each by its own distance, out and back
// once per loop (furthest apart halfway through). At time 0 it is the still's picture; it loops.

// Drawn in a 1920 x 1920 space, scaled to the canvas's longer side
const REF = 1920

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let angle = 0
	let drawRows: DrawDashRows = () => {}
	let slides: number[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.max(p.width, p.height) / REF
		const diag = p.dist(0, 0, p.width, p.height) / unit
		angle = p.random(p.TWO_PI)

		let dx = -diag * 0.5
		const minLen = p.random(5, 40)
		const maxLen = minLen * p.random(2, 12)
		let sep = p.random(2, p.random(30))
		let b = sep * p.random(0.8, 1)
		const g = p.random(0.2, 0.9)
		const rows: DashRow[] = []
		while (dx < diag * 0.5) {
			sep = p.random(2, p.random(30))
			b = sep * p.random(0.8, 1)
			dx += sep * 0.5
			let dy = -diag * 0.5
			const row: DashRow = {
				offset: -dx,
				weight: sep * g,
				start: dy,
				end: dy,
				dashes: [],
			}
			while (dy < diag * 0.5) {
				const from = dy
				dy += p.random(minLen, maxLen)
				const col = p.color(colors[p.floor(p.random(colors.length))])
				const alpha = p.random(50, 200) / 255
				row.dashes.push({
					from,
					to: dy,
					color: `rgba(${p.red(col)},${p.green(col)},${p.blue(col)},${alpha})`,
				})
				dy += b
			}
			row.end = dy
			rows.push(row)
			dx += sep * 0.5
		}
		// Each dash drawn twice, added, like the still
		drawRows = createDashRows(rows, unit * p.pixelDensity(), 2, "lighter")

		// Motion only, after all of the still's random calls: how far each row slides
		const reach = p.random(0.3, 0.6) * (minLen + maxLen)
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
		ctx.globalCompositeOperation = "lighter"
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
		algorithmName: "linetextures2_motion",
	})
}

new p5(sketch)
