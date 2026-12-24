import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Time spent drawing strokes per frame, in milliseconds
const FRAME_BUDGET = 50
// Strokes of the two passes on a 960 x 960 canvas
const FIRST_PASS = 300000
const SECOND_PASS = 100000

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let vw = 960
	let vh = 960
	let total = 0
	let firstCount = 0
	let cursor = 0
	// The drawing transform, set again each frame because the frame resets it
	let view = new DOMMatrix()

	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0
	let desRot = 0
	let detRot = 0
	let desCol = 0
	let detCol = 0
	let desMask = 0
	let detMask = 0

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

	const getColor = (value: number): Rgb => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = colors[Math.floor(v) % n]
		const c2 = colors[Math.floor(v + 1) % n]
		const t = (v % 1) ** 2
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	// Displaces a point along a noise field
	const desform = (x: number, y: number): [number, number] => {
		const ang =
			simplexNoise(desAng + x * detAng, desAng + y * detAng) * p.TAU * 2
		const des = simplexNoise(desDes + x * detDes, desDes + y * detDes) * 20
		return [x + Math.cos(ang) * des, y + Math.sin(ang) * des]
	}

	// A straight segment bent by the displacement field
	const vline = (x1: number, y1: number, x2: number, y2: number): void => {
		const cc = Math.max(Math.floor(p.dist(x1, y1, x2, y2) * 0.2), 2)
		ctx.beginPath()
		for (let i = 0; i < cc; i++) {
			const v = i / (cc - 1)
			const [x, y] = desform(p.lerp(x1, x2, v), p.lerp(y1, y2, v))
			if (i === 0) ctx.moveTo(x, y)
			else ctx.lineTo(x, y)
		}
		ctx.stroke()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in a space whose shorter side is 960, scaled to the canvas
		const unit = Math.min(p.width, p.height) / 960
		vw = p.width / unit
		vh = p.height / unit
		const density = ctx.canvas.width / p.width
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "rgb(250,250,250)"
		ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
		ctx.setTransform(unit * density, 0, 0, unit * density, 0, 0)
		view = ctx.getTransform()
		ctx.lineWidth = 1

		desAng = p.random(1000)
		detAng = p.random(0.006, 0.008) * 0.3
		desDes = p.random(1000)
		detDes = p.random(0.001, 0.0012) * 0.5
		desRot = p.random(1000)
		detRot = p.random(0.0008, 0.001)
		desCol = p.random(1000)
		detCol = p.random(0.006, 0.01) * 0.4
		desMask = p.random(1000)
		detMask = p.random(0.006, 0.01) * 0.5

		// Same density on any aspect ratio
		const area = (vw * vh) / (960 * 960)
		firstCount = Math.round(FIRST_PASS * area)
		total = firstCount + Math.round(SECOND_PASS * area)
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// First pass: long faint strokes where the mask noise is low.
	// Second pass: shorter strokes, shifted along the palette, where it is high.
	const stroke = (first: boolean): void => {
		const x = p.random(-40, vw + 40)
		const y = p.random(-40, vh + 40)
		const n = p.noise(desMask + x * detMask, desMask + y * detMask)
		const v = first ? 1 - n : n
		const lar = (first ? 20 : 2) + v * 30
		const ang = p.noise(desRot + x * detRot, desRot + y * detRot) * p.TAU * 2
		const dx = Math.cos(ang) * lar
		const dy = Math.sin(ang) * lar
		const alp = 120 * v ** 0.9
		const c = getColor(
			p.noise(desCol + x * detCol, desCol + y * detCol) * 5 +
				p.random(1) +
				(first ? 0 : 2),
		)
		ctx.strokeStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alp / 255})`
		vline(x, y, x + dx, y + dy)
	}

	p.draw = (): void => {
		if (cursor >= total) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		ctx.setTransform(view)
		ctx.lineWidth = 1
		const start = performance.now()
		while (cursor < total && performance.now() - start < FRAME_BUDGET) {
			const end = Math.min(total, cursor + 500)
			for (; cursor < end; cursor++) stroke(cursor < firstCount)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cocola",
	})
}

new p5(sketch)
