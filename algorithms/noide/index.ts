import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
	triangulatePoints,
} from "../../helpers/index.ts"
import { type Rgb, rgbaString, toRgb } from "../../helpers/rgbPalette.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SIZE = 960
// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 60

type Vec = { x: number; y: number }

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let tris: [Vec, Vec, Vec][] = []
	let cursor = 0
	let detDes = 0
	let desDes = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		rgb = toRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => rgb[p.floor(p.random(rgb.length))]

	// Shifts a point along two simplex noise fields
	const def = (x: number, y: number): Vec => {
		const xx =
			x +
			(simplexNoise(desDes + detDes * x, desDes + detDes * y, 999) * 2 - 1) *
				300
		const yy =
			y +
			(simplexNoise(desDes + detDes * xx, desDes + detDes * y, 111) * 2 - 1) *
				300
		return { x: xx, y: yy }
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		p.random(0.0012, 0.002)
		p.random(10000)
		detDes = p.random(0.0006, 0.001)
		desDes = p.random(10000)

		// Points spread well past the canvas, then a Delaunay mesh
		const points: Vec[] = []
		for (let i = 0; i < 100; i++) {
			let x = SIZE * p.random(-0.1, 1.1)
			let y = SIZE * p.random(-0.1, 1.1)
			x = p.lerp(x, SIZE * 0.5, -0.8)
			y = p.lerp(y, SIZE * 0.5, -0.8)
			points.push({ x, y })
		}
		tris = triangulatePoints(points)
		rcol()
		p.random(160, 200)
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// A bundle of faint waves twisting around the segment, warped by noise
	const linee = (x1: number, y1: number, x2: number, y2: number): void => {
		const lar = p.dist(x1, y1, x2, y2)
		const ang = Math.atan2(y2 - y1, x2 - x1)
		const amp = lar * p.random(0.3, 0.8) * 0.4 * p.random(1, 3)
		const turns = Math.trunc(p.random(4, 14))
		const cc = Math.trunc(p.random(140, 200) * 0.6)
		const da = p.TWO_PI / cc
		const cen = def(SIZE * 0.5, SIZE * 0.5)
		const shift = cen.x - SIZE * 0.5
		for (let k = 0; k < cc; k++) {
			ctx.beginPath()
			const a = ang + p.HALF_PI + k * da
			const ca = Math.cos(a) * amp
			const sa = Math.sin(a) * amp
			for (let j = 0; j <= lar; j++) {
				const v = j / lar
				const des =
					Math.sin(v * Math.PI) * Math.sin(v * turns * Math.PI + k * da)
				const q = def(
					x1 + (x2 - x1) * v + ca * des,
					y1 + (y2 - y1) * v + sa * des,
				)
				// Both axes are recentered by the horizontal shift of the center
				if (j === 0) ctx.moveTo(q.x - shift, q.y - shift)
				else ctx.lineTo(q.x - shift, q.y - shift)
			}
			ctx.stroke()
		}
	}

	const edgeStyle = (): void => {
		ctx.strokeStyle = rgbaString(rcol(), p.random(170, 200) * 0.018)
	}

	p.draw = (): void => {
		if (cursor >= tris.length) {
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
		ctx.globalCompositeOperation = "lighter"
		ctx.lineWidth = 1
		const start = performance.now()
		while (cursor < tris.length && performance.now() - start < FRAME_BUDGET) {
			const [a, b, c] = tris[cursor]
			rcol()
			edgeStyle()
			linee(a.x, a.y, b.x, b.y)
			edgeStyle()
			linee(b.x, b.y, c.x, c.y)
			edgeStyle()
			linee(c.x, c.y, a.x, a.y)
			cursor++
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "noide",
	})
}

new p5(sketch)
