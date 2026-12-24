import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 800
const BASE_W = 600
const BASE_H = 800
const DOTS = 1000000

// A million faint rings, denser toward the edges, and five clusters of white cells.
const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		// A CPU-backed context: a million small paths raster faster in software
		const element = document.createElement("canvas")
		element.getContext("2d", { willReadFrequently: true })
		p.createCanvas(dimensions.width, dimensions.height, p.P2D, element)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		generate()
	}

	const ring = (x: number, y: number, d: number): void => {
		ctx.beginPath()
		ctx.arc(x, y, d / 2, 0, Math.PI * 2)
	}

	const circle = (
		x: number,
		y: number,
		dim: number,
		cantidad: number,
	): void => {
		const r = dim / 2
		ctx.strokeStyle = "rgba(0, 0, 0, 0.784)"
		ctx.fillStyle = "#ffffff"
		for (let i = 0; i < cantidad; i++) {
			const dis = p.sin(p.random(0, p.PI / 2)) * r
			const ang = p.random(p.TWO_PI)
			ring(x + p.cos(ang) * dis, y + p.sin(ang) * dis, 10)
			ctx.fill()
			ctx.stroke()
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const width = p.width / unit
		const height = p.height / unit
		p.push()
		p.scale(unit)
		p.background(252)
		ctx.lineWidth = 1
		ctx.strokeStyle = "rgba(0, 0, 0, 0.039)"
		for (let i = 0; i < DOTS; i++) {
			const x = (Math.cos(p.random(p.PI)) * width) / 2 + width / 2
			const y = (Math.cos(p.random(p.PI)) * height) / 2 + height / 2
			ring(x, y, 2)
			ctx.stroke()
		}
		for (let i = 0; i < 5; i++) {
			circle(
				p.random(width),
				p.random(height),
				p.random(30, 200),
				p.floor(p.random(20, 1000)),
			)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "organico",
	})
}

new p5(sketch)
