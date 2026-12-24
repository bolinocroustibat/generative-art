import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { DoubleNoise } from "../../helpers/limo.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960
const CURVES = 20000
// Time spent drawing curves per frame, in milliseconds
const FRAME_BUDGET = 40

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D
	// Curves are drawn on a software-rendered layer, far faster for long thin paths
	let g: CanvasRenderingContext2D
	let dn: DoubleNoise
	let des = 0
	let det = 0
	let amp = 0
	let desLar = 0
	let detLar = 0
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
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		dn = new DoubleNoise(() => p.random(1))
		dn.octaves = 9
		des = p.random(1000)
		det = p.random(0.0006, 0.0008) * 0.8
		amp = p.random(16, 20) * p.random(0.5, 1)
		desLar = p.random(10000)
		detLar = p.random(0.001)
		const unit = p.min(p.width, p.height) / SPACE
		// Same density on any aspect ratio
		curveCount = p.round(
			(CURVES * p.width * p.height) / (unit * unit * SPACE * SPACE),
		)
		g.setTransform(1, 0, 0, 1, 0, 0)
		g.fillStyle = "rgb(250, 250, 250)"
		g.fillRect(0, 0, g.canvas.width, g.canvas.height)
		const scale = (unit * g.canvas.width) / p.width
		g.setTransform(scale, 0, 0, scale, 0, 0)
		g.lineWidth = 1
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	const curve = (width: number, height: number): void => {
		let x = width * p.random(0.05, 0.95)
		let y = height * p.random(0.05, 0.95)
		g.fillStyle = `rgba(0, 0, 0, ${p.random(100) / 255})`
		g.beginPath()
		g.arc(x, y, 1, 0, p.TWO_PI)
		g.fill()
		const ic = p.random(p.TWO_PI)
		const dc = p.random(0.1) * p.random(1)
		const lar = 80 * p.noise(desLar + x * detLar, desLar + y * detLar) - 20
		// The stroke alpha changes along the trunk: drawn in short runs
		g.beginPath()
		g.moveTo(x, y)
		for (let j = 0; j < lar; j++) {
			const a = dn.noise(dn.noise(des + x * det, des + y * det) * amp * 3) * amp
			x += Math.cos(a)
			y += Math.sin(a)
			g.lineTo(x, y)
			if (j % 4 === 3) {
				g.strokeStyle = `rgba(80, 80, 80, ${(50 + p.cos(ic + j * dc) * 40) / 255})`
				g.stroke()
				g.beginPath()
				g.moveTo(x, y)
			}
		}
		const gray = p.random(255) * p.random(1)
		const lx = x
		const ly = y
		const lar2 = p.random(26, 32)
		for (let j = 0; j < lar2; j++) {
			x = lx
			y = ly
			const da = p.random(p.TWO_PI)
			const v1 = p.random(0.5, 1.5)
			const lar3 = p.random(4, 12)
			for (let k = 0; k < lar3; k++) {
				const a =
					dn.noise(dn.noise(des + x * det * 10, des + y * det * 10) * amp * 3) *
						amp +
					da
				x += Math.cos(a) * v1
				y += Math.sin(a) * v1
				g.lineTo(x, y)
			}
		}
		g.strokeStyle = `rgba(${gray}, ${gray}, ${gray}, ${20 / 255})`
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
		algorithmName: "limo002",
	})
}

new p5(sketch)
