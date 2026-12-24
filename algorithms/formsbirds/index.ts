import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Point = [number, number]

// Time spent drawing forms per frame, in milliseconds
const FRAME_BUDGET = 60

// Closed Catmull-Rom spline through the points, like Processing's curvePoint with tightness 0
class Spline {
	points: Point[]
	length = 0

	constructor(points: Point[]) {
		this.points = points
		const res = 10
		for (let i = 0; i < points.length; i++) {
			let ant = this.getPointLin(i)
			for (let j = 1; j <= res; j++) {
				const act = this.getPointLin(i + j / res)
				this.length += Math.hypot(act[0] - ant[0], act[1] - ant[1])
				ant = act
			}
		}
	}

	getPointLin(value: number): Point {
		const v = value % this.points.length
		return this.calculatePoint(Math.floor(v), v % 1)
	}

	calculatePoint(ind: number, m: number): Point {
		const ps = this.points.length
		const p1 = this.points[(ind - 1 + ps) % ps]
		const p2 = this.points[ind % ps]
		const p3 = this.points[(ind + 1) % ps]
		const p4 = this.points[(ind + 2) % ps]
		return [
			curvePoint(p1[0], p2[0], p3[0], p4[0], m),
			curvePoint(p1[1], p2[1], p3[1], p4[1], m),
		]
	}

	getCenter(): Point {
		let x = 0
		let y = 0
		for (const point of this.points) {
			x += point[0]
			y += point[1]
		}
		return [x / this.points.length, y / this.points.length]
	}
}

const curvePoint = (
	a: number,
	b: number,
	c: number,
	d: number,
	t: number,
): number => {
	const t2 = t * t
	const t3 = t2 * t
	return (
		0.5 *
		(2 * b +
			(-a + c) * t +
			(2 * a - 5 * b + 4 * c - d) * t2 +
			(-a + 3 * b - 3 * c + d) * t3)
	)
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	// The Processing sketch was 960 x 960
	let unit = 1
	let formCount = 0
	let cursor = 0

	// WEBGL blends vertex colors across each triangle like Processing's P2D renderer
	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	// Forms are drawn over several frames; the random state carries over
	p.draw = (): void => {
		const canvas = p.drawingContext.canvas as HTMLCanvasElement
		if (cursor >= formCount) {
			if (p.isLooping()) {
				p.noLoop()
				canvas.dataset.done = "true"
			}
			return
		}
		// Processing coordinates: origin at the top-left corner
		p.resetMatrix()
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()
		const start = performance.now()
		while (cursor < formCount && performance.now() - start < FRAME_BUDGET) {
			drawForm()
			cursor++
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / 960

		const back = rgbColors[p.floor(p.random(rgbColors.length))]
		p.background(back[0], back[1], back[2])

		// 100 forms on a 960 x 960 canvas, same density on any aspect ratio
		formCount = p.round((100 * p.width * p.height) / (960 * 960 * unit * unit))
		cursor = 0
		const canvas = p.drawingContext.canvas as HTMLCanvasElement
		canvas.dataset.done = "false"
		p.loop()
	}

	const drawForm = (): void => {
		const ss = 960 * unit * p.random(0.02, 0.8) * p.random(0.4, 1)
		const cc = p.floor(p.random(3, 6))
		const points: Point[] = []
		for (let i = 0; i < cc; i++) {
			points.push([p.random(-ss, ss), p.random(-ss, ss)])
		}
		const spline = new Spline(points)

		p.push()
		p.translate(p.random(p.width), p.random(p.height))
		const amp = p.random(0.6) * p.random(1)
		const center = spline.getCenter()

		const len = p.floor(spline.length)
		const outline: Point[] = []
		for (let i = 0; i <= len; i++) {
			outline.push(spline.getPointLin((i / len) * cc))
		}

		// Shadow: the outline scaled by 1.2, fading toward its edge
		const dd = 1.2
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < len; i++) {
			const p1 = outline[i]
			const p2 = outline[i + 1]
			p.fill(0, 0, 0, 0)
			p.vertex(
				(p1[0] - center[0]) * dd + center[0],
				(p1[1] - center[1]) * dd + center[1],
			)
			p.vertex(
				(p2[0] - center[0]) * dd + center[0],
				(p2[1] - center[1]) * dd + center[1],
			)
			p.fill(0, 0, 0, 40)
			p.vertex(center[0], center[1])
		}
		p.endShape()

		const col = p.random(rgbColors.length)
		const ccol = col + p.random(-0.5, 0.5)
		const centerColor = getColor(ccol)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < len; i++) {
			const p1 = outline[i]
			const p2 = outline[i + 1]
			const c1 = getColor(col + p.cos((i / len) * p.TWO_PI) * amp)
			const c2 = getColor(col + p.cos(((i + 1) / len) * p.TWO_PI) * amp)
			p.fill(c1[0], c1[1], c1[2])
			p.vertex(p1[0], p1[1])
			p.fill(c2[0], c2[1], c2[2])
			p.vertex(p2[0], p2[1])
			p.fill(centerColor[0], centerColor[1], centerColor[2])
			p.vertex(center[0], center[1])
		}
		p.endShape()

		const white: Rgb = [255, 255, 255]
		const c = p.floor(p.random(12))
		for (let i = 0; i < c; i++) {
			const ang = p.random(p.TWO_PI)
			const dis = p.random(1) ** 2 * ss
			const s = p.random(4, 8) * p.random(1) * unit
			const xx = center[0] + p.cos(ang) * dis
			const yy = center[1] + p.sin(ang) * dis
			const ccc: Rgb = [
				p.lerp(centerColor[0], 255, 0.4),
				p.lerp(centerColor[1], 255, 0.4),
				p.lerp(centerColor[2], 255, 0.4),
			]
			arc2(xx, yy, s, s * 10.2, ccc, 16, 0)
			arc2(xx, yy, s, s * 3, white, 6, 0)
			p.fill(centerColor[0], centerColor[1], centerColor[2])
			p.ellipse(xx, yy, s, s)
		}
		p.pop()
	}

	// Ring between diameters s1 and s2, fading from alpha alp1 to alp2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = Math.max(1, Math.floor(Math.max(r1, r2) * p.PI))
		const da = p.TWO_PI / cc
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < cc; i++) {
			const a1 = da * i
			const a2 = a1 + da
			const in1: Point = [x + Math.cos(a1) * r1, y + Math.sin(a1) * r1]
			const in2: Point = [x + Math.cos(a2) * r1, y + Math.sin(a2) * r1]
			const out1: Point = [x + Math.cos(a1) * r2, y + Math.sin(a1) * r2]
			const out2: Point = [x + Math.cos(a2) * r2, y + Math.sin(a2) * r2]
			p.fill(col[0], col[1], col[2], alp1)
			p.vertex(in1[0], in1[1])
			p.vertex(in2[0], in2[1])
			p.fill(col[0], col[1], col[2], alp2)
			p.vertex(out2[0], out2[1])
			p.fill(col[0], col[1], col[2], alp1)
			p.vertex(in1[0], in1[1])
			p.fill(col[0], col[1], col[2], alp2)
			p.vertex(out2[0], out2[1])
			p.vertex(out1[0], out1[1])
		}
		p.endShape()
	}

	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "formsbirds",
	})
}

new p5(sketch)
