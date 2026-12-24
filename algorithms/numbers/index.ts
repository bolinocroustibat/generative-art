import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Digits drawn per frame budget, in milliseconds
const FRAME_BUDGET = 40
// Archivo Black is not bundled: fall back to other heavy sans-serif faces
const FONT_FAMILY = '"Archivo Black", "Arial Black", Impact, sans-serif'

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D
	let mainCtx: CanvasRenderingContext2D
	let unit = 1
	let det = 0
	let des = 0
	let count = 0
	let cursor = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		mainCtx = p.drawingContext as CanvasRenderingContext2D
		// Software-backed layer: thousands of small text draws rasterize faster there
		const layer = document.createElement("canvas")
		layer.width = mainCtx.canvas.width
		layer.height = mainCtx.canvas.height
		const layerCtx = layer.getContext("2d", { willReadFrequently: true })
		if (!layerCtx) throw new Error("2D context unavailable")
		ctx = layerCtx
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		mainCtx.canvas.dataset.done = "false"
		const d = p.pixelDensity()
		ctx.setTransform(d, 0, 0, d, 0, 0)
		ctx.fillStyle = "rgb(230, 230, 230)"
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.textAlign = "center"
		ctx.textBaseline = "middle"

		p.noiseDetail(1)

		// The Processing sketch was 960 x 960 with 1000 digits
		unit = p.min(p.width, p.height) / 960
		count = p.round((1000 * p.width * p.height) / (960 * 960 * unit * unit))
		det = p.random(0.02) / unit
		des = p.random(p.TWO_PI)
		cursor = 0
		p.loop()
	}

	// Each digit is stamped along a noise flow path, fading from light to dark
	p.draw = (): void => {
		if (cursor >= count) {
			if (p.isLooping()) {
				p.noLoop()
				mainCtx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (cursor < count && performance.now() - start < FRAME_BUDGET) {
			const val = p.floor(p.random(10))
			let x = p.random(-100 * unit, p.width + 100 * unit)
			let y = p.random(-100 * unit, p.height + 100 * unit)
			const vel = 0.5 * unit

			const sub = 200
			const size = p.floor(p.random(8, 96)) * unit
			ctx.font = `${size}px ${FONT_FAMILY}`
			const label = String(val)
			for (let j = 0; j < sub; j++) {
				const gray = p.map(j, 0, sub, 230, 30)
				ctx.fillStyle = `rgba(${gray}, ${gray}, ${gray}, ${50 / 255})`
				ctx.fillText(label, x, y)
				const ang = p.noise(des + x * det, des + y * det) * p.TWO_PI
				x += p.cos(ang) * vel
				y += p.sin(ang) * vel
			}
			cursor++
		}
		mainCtx.drawImage(ctx.canvas, 0, 0, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "numbers",
	})
}

new p5(sketch)
