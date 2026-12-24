import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { DoubleNoise } from "../../helpers/limo.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960
const CURVES = 9000
// Time spent drawing curves per frame, in milliseconds
const FRAME_BUDGET = 40

const sketch = (p: p5) => {
	let seed: number
	let colors: string[]
	let ctx: CanvasRenderingContext2D
	// Curves are drawn on a software-rendered layer, far faster for long thin paths
	let g: CanvasRenderingContext2D
	let dn: DoubleNoise
	let des = 0
	let det = 0
	let amp = 0
	let cursor = 0
	let curveCount = CURVES

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const layer = document.createElement("canvas")
		layer.width = ctx.canvas.width
		layer.height = ctx.canvas.height
		const layerContext = layer.getContext("2d", { willReadFrequently: true })
		if (!layerContext) throw new Error("No 2D context")
		g = layerContext
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		dn = new DoubleNoise(() => p.random(1))
		dn.octaves = 9
		des = p.random(1000)
		det = p.random(0.0006, 0.0008) * 0.4
		amp = p.random(16, 20) * p.random(0.5, 1)
		const unit = p.min(p.width, p.height) / SPACE
		// Same density on any aspect ratio
		curveCount = p.round(
			(CURVES * p.width * p.height) / (unit * unit * SPACE * SPACE),
		)
		g.setTransform(1, 0, 0, 1, 0, 0)
		g.fillStyle = "rgb(230, 230, 230)"
		g.fillRect(0, 0, g.canvas.width, g.canvas.height)
		const scale = (unit * g.canvas.width) / p.width
		g.setTransform(scale, 0, 0, scale, 0, 0)
		g.lineWidth = 1
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	const curve = (width: number, height: number): void => {
		let x = p.random(width)
		let y = p.random(height)
		const col = p.color(getRandomColor(p, colors))
		g.fillStyle = `rgba(0, 0, 0, ${80 / 255})`
		g.beginPath()
		g.arc(x, y, 1, 0, p.TWO_PI)
		g.fill()
		const strokeWith = (alpha: number): void => {
			col.setAlpha(alpha)
			g.strokeStyle = col.toString()
		}
		// The stroke alpha changes along the first 300 steps: drawn in short runs
		g.beginPath()
		g.moveTo(x, y)
		for (let j = 0; j < 300; j++) {
			const a = dn.noise(dn.noise(des + x * det, des + y * det) * amp * 3) * amp
			x += Math.cos(a)
			y += Math.sin(a)
			g.lineTo(x, y)
			if (j % 10 === 9) {
				strokeWith(100 + p.cos(j * 0.1) * 20)
				g.stroke()
				g.beginPath()
				g.moveTo(x, y)
			}
		}
		const lx = x
		const ly = y
		strokeWith(100 + p.cos(299 * 0.1) * 20)
		for (let j = 0; j < 20; j++) {
			x = lx
			y = ly
			const da = p.random(p.TWO_PI)
			const v1 = p.random(0.5, 1.5)
			for (let k = 0; k < 90; k++) {
				const a =
					dn.noise(dn.noise(des + x * det * 10, des + y * det * 10) * amp * 3) *
						amp +
					da
				x += Math.cos(a) * v1
				y += Math.sin(a) * v1
				g.lineTo(x, y)
				// Short runs stroke much faster than one long tangled path
				if (k % 15 === 14) {
					g.stroke()
					g.beginPath()
					g.moveTo(x, y)
				}
			}
		}
		g.stroke()
	}

	p.draw = (): void => {
		if (cursor >= curveCount) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const unit = p.min(p.width, p.height) / SPACE
		const start = performance.now()
		while (cursor < curveCount && performance.now() - start < FRAME_BUDGET) {
			curve(p.width / unit, p.height / unit)
			cursor++
		}
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(g.canvas, 0, 0)
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "limo",
	})
}

new p5(sketch)
