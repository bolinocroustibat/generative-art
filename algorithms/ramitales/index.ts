import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { rgba } from "../../helpers/qudes.ts"

const TRUNKS = 100
const STRANDS = 60
const STEPS = 1000
// Steps of a strand drawn with one color
const CHUNK = 20
// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let width = 960
	let height = 960
	let trunk = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Drawn in a space 960 units on the short side, scaled to the canvas
		unit = p.min(p.width, p.height) / 960
		width = p.width / unit
		height = p.height / unit
		p.background(255)
		trunk = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Trunks are drawn one after another over several frames
	p.draw = (): void => {
		if (trunk >= TRUNKS) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.scale(unit * p.pixelDensity(), unit * p.pixelDensity())
		while (trunk < TRUNKS && performance.now() - start < FRAME_BUDGET) {
			drawTrunk()
			trunk++
		}
		ctx.restore()
	}

	const drawTrunk = (): void => {
		let x = width * p.random(p.random(0.5), p.random(0.5, 1))
		let y = height * p.random(p.random(0.2), p.random(0.2, 1))
		x = x - (x % 10) + 5
		y = y - (y % 10) + 5

		const s = width * p.random(0.1) * p.random(0.6, 1) * p.random(0.2, 1)
		const r = s * 0.5
		const col1 = rcol()
		const col2 = rcol()

		// Column fading down to the bottom edge
		const gradient = ctx.createLinearGradient(0, y, 0, height)
		gradient.addColorStop(0, rgba(p, col1, 250))
		gradient.addColorStop(1, rgba(p, col1, 0))
		ctx.fillStyle = gradient
		ctx.fillRect(x - r, y, r * 2, height - y)

		const det = p.random(0.01)
		const c1 = p.color(col1)
		const c2 = p.color(col2)
		ctx.lineCap = "butt"
		ctx.lineJoin = "round"

		// Ribbons that start on the top edge and bend along a noise field
		for (let j = 0; j < STRANDS; j++) {
			const ss = r * p.random(0.2)
			const rr = ss * 0.5
			let xx = x + p.random(-r + rr, r - rr)
			let yy = y
			const ia = simplexNoise(xx * det, yy * det) * 20
			ctx.lineWidth = rr * 2
			ctx.beginPath()
			ctx.moveTo(xx, yy)
			for (let k = 0; k < STEPS; k++) {
				const a = simplexNoise(xx * det, yy * det) * 20 - ia + p.PI * 1.5
				xx += Math.cos(a)
				yy += Math.sin(a)
				ctx.lineTo(xx, yy)
				if ((k + 1) % CHUNK === 0 || k === STEPS - 1) {
					const v = (k + 1 - CHUNK / 2) / STEPS
					ctx.strokeStyle = p.lerpColor(c1, c2, v).toString()
					ctx.stroke()
					ctx.beginPath()
					ctx.moveTo(xx, yy)
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ramitales",
	})
}

new p5(sketch)
