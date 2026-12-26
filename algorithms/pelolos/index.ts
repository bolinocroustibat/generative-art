import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers"

// Time spent drawing rows per frame, in milliseconds
const FRAME_BUDGET = 30

let seed: number
let colors: string[]

const sketch = (p: p5) => {
	let ctx: CanvasRenderingContext2D
	let rowCount = 0
	let rowHeight = 0
	let det = 0
	let row = 0

	p.setup = async () => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pelolos",
	})

	const generate = () => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getRandomColor())

		rowCount = p.floor(p.random(160, 320 * 20))
		rowHeight = p.height / rowCount
		det = p.random(0.006)
		row = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Rows draw over several frames: there are 160 to 6400 of them
	p.draw = () => {
		const start = performance.now()
		while (row < rowCount && performance.now() - start < FRAME_BUDGET) {
			drawRow(row)
			row++
		}
		if (row >= rowCount) {
			ctx.canvas.dataset.done = "true"
			p.noLoop()
		}
	}

	// A row is a line walked through noise, drawn as a strip of quads 2 px tall. The strip is one
	// path, filled once with the color of its last quad and stroked in translucent black.
	const drawRow = (i: number) => {
		let lx = 0
		let ly = (i + 0.5) * rowHeight
		det *= p.random(0.98, 1.02)
		const vel = (0.2 + p.noise(lx * det * 0.2, ly * det * 0.2) * 1.2) * 3

		const path = new Path2D()
		let px = 0
		let py = 0
		let lastY = 0
		const steps = p.floor(p.width * 0.4)
		for (let j = 0; j <= steps; j++) {
			const amp = p.pow(p.map(j, 0, p.width * 0.5, 0, 1), 2.8) * 4
			const ang = p.map(
				p.noise(lx * det, ly * det),
				0,
				1,
				p.PI * (2 - amp),
				p.PI * (2 + amp),
			)
			if (j > 0) {
				path.moveTo(px, py)
				path.lineTo(lx, ly)
				path.lineTo(lx, ly + 2)
				path.lineTo(px, py + 2)
				path.closePath()
				lastY = py
			}
			px = lx
			py = ly
			lx += p.cos(ang) * vel
			ly += p.sin(ang) * vel
		}

		// A stroke color the strip never shows, drawn to keep the random sequence
		p.random(colors.length)
		p.strokeWeight(p.random(0.5, 1.2))
		const baseIndex = (p.cos(i * 0.02) * 0.5 + 0.5) * colors.length
		const colorStep = p.random(0.05, 0.15)

		// The last quad starts at point steps - 1 of the steps + 1 points
		const col = getInterpolatedColor(
			baseIndex + ((steps - 1) / (steps + 1)) * colorStep * colors.length,
		)
		const alpha = p.map(lastY, 0, p.height, 255, 180) * 0.5
		p.fill(p.color(p.red(col), p.green(col), p.blue(col), alpha))
		p.stroke(0, 8)
		ctx.fill(path)
		ctx.stroke(path)
	}

	const getRandomColor = (): p5.Color => {
		return p.color(colors[p.floor(p.random(colors.length))])
	}

	const getInterpolatedColor = (v: number): p5.Color => {
		v = p.abs(v)
		v = v % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, v % 1)
	}
}

new p5(sketch)
