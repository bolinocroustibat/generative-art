import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 960 x 960
const BASE = 960

type Ball = { x: number; y: number; z: number }

// Hairy balls: packed discs of short translucent strokes, with loose hairs drifting
// toward the edges of the canvas.
const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		// A CPU-backed context: hundreds of thousands of strokes raster faster in software
		const element = document.createElement("canvas")
		element.getContext("2d", { willReadFrequently: true })
		p.createCanvas(dimensions.width, dimensions.height, p.P2D, element)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		generate()
	}

	const line = (x1: number, y1: number, x2: number, y2: number): void => {
		ctx.beginPath()
		ctx.moveTo(x1, y1)
		ctx.lineTo(x2, y2)
		ctx.stroke()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width / BASE, p.height / BASE)
		const width = p.width / unit
		const height = p.height / unit
		// Sizes were relative to the square sketch's width
		const size = BASE
		p.push()
		p.scale(unit)
		p.background(240)

		const points: Ball[] = []
		for (let i = 0; i < 300; i++) {
			const a: Ball = {
				x: width * p.random(0.1, 0.9),
				y: height * p.random(0.1, 0.9),
				z: p.random(0.4) * p.random(1),
			}
			let add = true
			for (const q of points) {
				if (p.dist(a.x, a.y, q.x, q.y) < size * (a.z + q.z) * 1.1) {
					add = false
					break
				}
			}
			if (add) points.push(a)
		}

		ctx.strokeStyle = "rgba(0, 0, 0, 0.118)"
		ctx.lineWidth = 1
		ctx.lineCap = "round"
		for (const aux of points) {
			const xx = aux.x
			const yy = aux.y
			const mr = aux.z
			const cc = p.floor(p.PI * p.floor(p.map(mr, 0, 0.4, 0, 40000)))
			for (let i = 0; i < cc; i++) {
				const r = size * (mr - p.random(mr) * p.random(0.1, 1))
				let a = p.random(p.TWO_PI)
				const x = xx + p.cos(a) * r
				const y = yy + p.sin(a) * r
				a += p.random(-0.3, 0.3)
				const l =
					p.random(mr * 120) *
					p.sin((p.map(r, 0, size * 0.4, 0.1, 1) * p.PI) / 2)
				line(x, y, x + p.cos(a) * l, y + p.sin(a) * l)
			}
		}

		const diag = p.dist(0, 0, width, height)
		for (let i = 0; i < 300000; i++) {
			const x = p.random(width)
			const y = p.random(height)
			if (
				p.random(1 - p.dist(x, y, width / 2, height / 2) / (diag * 0.5)) > 0.1
			)
				continue
			const lar = p.random(4, 8)
			const a = p.random(p.TWO_PI)
			const x1 = x + p.cos(a) * -lar
			const y1 = y + p.sin(a) * -lar
			const x2 = x + p.cos(a) * lar
			const y2 = y + p.sin(a) * lar
			let draw = true
			for (const q of points) {
				const limit = size * q.z * 1.1 + 2
				if (
					p.dist(q.x, q.y, x1, y1) < limit ||
					p.dist(q.x, q.y, x2, y2) < limit
				) {
					draw = false
					break
				}
			}
			if (draw) line(x1, y1, x2, y2)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "bolaspeludas",
	})
}

new p5(sketch)
