import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space seen through a perspective camera, scaled to the canvas
const SPACE = 960
const BALLS = 300
const POINTS_PER_BALL = 20000
const FRAME_BUDGET = 60
// Point opacity, out of 255
const ALPHA = 90

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let image: ImageData
	let pixelWidth = 0
	let pixelHeight = 0
	let cursor = 0

	const fov = Math.PI / 2.6
	// Eye distance of the default camera; the field of view is narrowed to fov
	const eyeZ = SPACE / 2 / Math.tan(Math.PI / 6)
	const focal = SPACE / 2 / Math.tan(fov / 2)
	const near = focal / 10

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	p.draw = (): void => {
		if (cursor >= BALLS) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (cursor < BALLS && performance.now() - start < FRAME_BUDGET) {
			const d = 0.5
			const x = SPACE * p.random(-d, d)
			const y = SPACE * p.random(-d, d)
			const z = SPACE * p.random(-d, d)
			ball(x, y, z)
			cursor++
		}
		ctx.putImageData(image, 0, 0)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		pixelWidth = ctx.canvas.width
		pixelHeight = ctx.canvas.height
		image = ctx.createImageData(pixelWidth, pixelHeight)
		const data = image.data
		for (let i = 3; i < data.length; i += 4) data[i] = 255
		ctx.putImageData(image, 0, 0)
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	const ball = (x: number, y: number, z: number): void => {
		const s = 40 * p.random(0.4, 1.8)
		const det = p.random(0.01) * 0.2
		const c = p.color(rcol())
		const r = p.red(c)
		const g = p.green(c)
		const b = p.blue(c)
		const ns = s * p.random(1) * 0.3
		const amp = p.random(200) * p.random(1)

		const data = image.data
		const unit = Math.min(pixelWidth, pixelHeight) / SPACE
		const cx = pixelWidth / 2
		const cy = pixelHeight / 2
		const dot = Math.max(1, Math.round(0.8 * unit))
		const half = dot / 2
		const alpha = ALPHA / 255
		const keep = 1 - alpha
		for (let i = 0; i < POINTS_PER_BALL; i++) {
			const a1 = p.random(p.TWO_PI)
			const a2 = p.random(p.TWO_PI)
			const xx = x + Math.cos(a1) * Math.cos(a2) * ns
			const yy = y + Math.sin(a1) * Math.cos(a2) * ns
			const zz = z + Math.sin(a2) * s
			// Noise displacement, both angles share one noise value
			const n = simplexNoise(xx * det, yy * det, zz * det) * p.TWO_PI * 2
			const da = simplexNoise(zz * det, yy * det, xx * det) * amp
			const px = (xx + Math.cos(n) * Math.cos(n) * da) * 1.8
			const py = (yy + Math.sin(n) * Math.cos(n) * amp) * 1.8
			const pz = (zz + Math.sin(n) * da) * 1.8
			const depth = eyeZ - pz
			if (depth < near) continue
			const k = (focal / depth) * unit
			const sx = Math.round(cx + px * k - half)
			const sy = Math.round(cy + py * k - half)
			for (let oy = 0; oy < dot; oy++) {
				const yy2 = sy + oy
				if (yy2 < 0 || yy2 >= pixelHeight) continue
				for (let ox = 0; ox < dot; ox++) {
					const xx2 = sx + ox
					if (xx2 < 0 || xx2 >= pixelWidth) continue
					const idx = (yy2 * pixelWidth + xx2) * 4
					data[idx] = data[idx] * keep + r * alpha
					data[idx + 1] = data[idx + 1] * keep + g * alpha
					data[idx + 2] = data[idx + 2] * keep + b * alpha
				}
			}
		}
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cafa",
	})
}

new p5(sketch)
