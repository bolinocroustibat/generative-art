import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Vec = { x: number; y: number }

// Time spent drawing walkers per frame, in milliseconds
const FRAME_BUDGET = 50

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let points: Vec[] = []
	let cursor = 0
	// The drawing transform, set again each frame because the frame resets it
	let view = new DOMMatrix()

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rgba = (c: Rgb, a: number): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a / 255})`

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const lerpRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]

	const line = (x1: number, y1: number, x2: number, y2: number): void => {
		ctx.beginPath()
		ctx.moveTo(x1, y1)
		ctx.lineTo(x2, y2)
		ctx.stroke()
	}

	const dot = (x: number, y: number, s: number): void => {
		ctx.beginPath()
		ctx.arc(x, y, s * 0.5, 0, Math.PI * 2)
		ctx.fill()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in a space whose shorter side is 960, scaled to the canvas
		const unit = Math.min(p.width, p.height) / 960
		const vw = p.width / unit
		const vh = p.height / unit
		const density = ctx.canvas.width / p.width
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "rgb(240,240,240)"
		ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
		ctx.setTransform(unit * density, 0, 0, unit * density, 0, 0)
		view = ctx.getTransform()
		ctx.lineWidth = 1

		const dd = 80
		points = []
		// Same number of walkers per area as 220 on a 960 x 960 canvas
		const count = Math.round((220 * vw * vh) / (960 * 960))
		for (let i = 0; i < count; i++) {
			let x = p.random(vw + dd)
			let y = p.random(vh + dd)
			x -= x % dd
			y -= y % dd
			points.push({ x, y })
			if (p.random(1) < 0.5) {
				ctx.fillStyle = rgba(rcol(), 255)
				const ss = p.random(1) < 0.5 ? dd * 0.25 : dd * 0.125
				dot(x, y, ss)
			}
		}

		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// One walker: a noise-steered path that sweeps a band of short strokes
	const walk = (start: Vec): void => {
		let { x, y } = start
		const col = rcol()
		let col2 = rcol()
		const det = p.random(0.01, p.random(0.02, 0.05))
		const des = p.random(1000)
		const ang = p.random(p.TAU)
		const amp = p.random(250, 320) * p.random(0.2, 1)
		const maxAlp = p.random(160, 240)
		const movs = p.floor(p.random(1000, 8000)) * 2
		const maxDis =
			p.random(p.random(180, 320), 520) * p.random(0.2, 1) * 0.4 * p.random(1)
		const maxCol = p.random(p.random(0.5, 0.8), 1)
		const vel = p.random(0.03, 0.1) * 0.6
		const black = p.random(0.6, 0.9)
		const prob = p.random(0.01) * p.random(1)
		// Kept for the random sequence: the noise detail is not used by the walk
		p.random(8)

		for (let j = 0; j < movs; j++) {
			if (p.random(1) < prob) col2 = rcol()
			const a = ang + simplexNoise(des + x * det, des + y * det) * amp
			const ax = x
			const ay = y
			x += Math.cos(a) * vel
			y += Math.sin(a) * vel

			const movAmp = Math.sin(p.map(j, 0, movs, 0, Math.PI))
			const dis = maxDis * p.random(0.8, 1) * movAmp * p.random(0.8, 1)
			const base = lerpRgb(rcol(), col, p.random(maxCol))
			const strokeColor = lerpRgb(base, [0, 0, 0], p.random(black))
			ctx.strokeStyle = rgba(strokeColor, p.random(maxAlp) * p.random(0.5, 1))
			const da = p.random(-0.04, 0.04) + p.random(p.TAU)
			const x1 = x + Math.cos(a - p.HALF_PI + da) * dis
			const y1 = y + Math.sin(a - p.HALF_PI + da) * dis
			const x2 = x + Math.cos(a + p.HALF_PI + da) * dis
			const y2 = y + Math.sin(a + p.HALF_PI + da) * dis
			line(x1, y1, x2, y2)
			ctx.strokeStyle = "rgba(255,255,255,0.078)"
			line(ax, ay, x, y)

			ctx.fillStyle = rgba(col2, p.random(120, 250))
			const s = p.random(p.random(1.4, p.random(1.4, 2)))
			if (p.random(1) < 0.5) dot(x1, y1, s)
			if (p.random(1) < 0.5) dot(x2, y2, s)
		}
	}

	p.draw = (): void => {
		if (cursor >= points.length) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		ctx.setTransform(view)
		ctx.lineWidth = 1
		const start = performance.now()
		while (cursor < points.length && performance.now() - start < FRAME_BUDGET) {
			walk(points[cursor])
			cursor++
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ciserp",
	})
}

new p5(sketch)
