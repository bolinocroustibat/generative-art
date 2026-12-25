import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	mixRgb,
	paletteRgb,
	type Rgb,
	rgbaString,
	toRgb,
} from "../../helpers/rgbPalette.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SIZE = 960
const COUNT = 300000
// Time spent drawing strokes per frame, in milliseconds
const FRAME_BUDGET = 60
const DARK: Rgb = [0x16, 0x10, 0x26]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgb: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let cursor = COUNT
	let detAmp = 0
	let detAng = 0
	let detAlp = 0
	let detCol = 0
	let detLen = 0
	let detDes = 0
	let desDes = 0
	let ix = 0
	let iy = 0

	p.setup = async (): Promise<void> => {
		seed = p.floor(p.random(999999))
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgb = toRgb(p, colors)
		generate()
	}

	const getDes = (x: number, y: number, z: number): number =>
		(p.noise(desDes + detDes * x, desDes + detDes * y, z) * 2 - 1) * 800

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(colors[p.floor(p.random(colors.length))])

		detAmp = p.random(0.01) * p.random(1)
		detAng = p.random(0.002)
		detAlp = p.random(0.002)
		detCol = p.random(0.002)
		detLen = p.random(0.002)
		detDes = p.random(0.001)
		desDes = p.random(10000)
		ix = getDes(SIZE * 0.5, SIZE * 0.5, 999)
		iy = getDes(SIZE * 0.5, SIZE * 0.5, 111)

		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// One tuft: 24 pairs of short strokes fanning around a swirl direction
	const tuft = (): void => {
		const cx = SIZE * 0.5
		const cy = SIZE * 0.5
		const len = 2
		const bb = -120
		let x = p.random(bb, SIZE - bb)
		let y = p.random(bb, SIZE - bb)
		x -= (x % 2) * 0.5
		y -= (y % 2) * 0.5
		x -= (x % 10) * 0.1
		y -= (y % 10) * 0.1
		let a = Math.atan2(cy - y, cx - x)
		const d = p.dist(cx, cy, x, y) / (SIZE * 0.72)
		a += Math.cos(a * p.TWO_PI * 4) * 0.3
		const aa = (p.noise(x * detAng, y * detAng) * 2 - 1) * p.HALF_PI * 5
		a += (d + a) * p.TWO_PI * 0.1
		const c = p.noise(x * detCol, y * detCol, 200)
		let amp = p.noise(x * detAmp, y * detAmp) * 10
		if (d > 2.6) amp *= 0.1
		else {
			const dd = (0.6 - d) * p.random(p.random(p.random(1)), 1)
			x += Math.cos(a + p.HALF_PI) * dd * SIZE * 1.2
			y += Math.sin(a + p.HALF_PI) * dd * SIZE * 1.2
		}
		amp *= p.noise(x * detLen, y * detLen, 10)
		let col = paletteRgb(
			rgb,
			c * colors.length * 2 + p.random(1.5) * p.random(1),
			0.6,
		)
		col = mixRgb(col, DARK, p.random(0.3))

		x += getDes(x, y, 999) - ix
		y += getDes(x, y, 111) - iy

		const alp = p.lerp(40, 120, p.noise(x * detAlp, y * detAlp))
		const r = len * amp * 2
		for (let k = 0; k < 24; k++) {
			const val = (k + 1) / 24
			ctx.strokeStyle = rgbaString(col, alp * Math.sin(Math.PI * val))
			ctx.beginPath()
			ctx.moveTo(x + Math.cos(a - aa) * r, y + Math.sin(a - aa) * r)
			ctx.lineTo(x, y)
			ctx.lineTo(x + Math.cos(a + aa) * r, y + Math.sin(a + aa) * r)
			ctx.stroke()
			a += 0.1
		}
	}

	p.draw = (): void => {
		if (cursor >= COUNT) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const unit = Math.max(p.width, p.height) / SIZE
		ctx.save()
		ctx.translate((p.width - SIZE * unit) / 2, (p.height - SIZE * unit) / 2)
		ctx.scale(unit, unit)
		ctx.lineWidth = 1
		const start = performance.now()
		while (cursor < COUNT && performance.now() - start < FRAME_BUDGET) {
			for (let i = 0; i < 200 && cursor < COUNT; i++, cursor++) tuft()
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "houjun",
	})
}

new p5(sketch)
