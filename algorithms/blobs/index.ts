import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Vec = { x: number; y: number }

// Catmull-Rom point, same as Processing's curvePoint with curveTightness(0)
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

// Closed spline through its control points
class Spline {
	points: Vec[]
	length = 0

	constructor(points: Vec[]) {
		this.points = points
		const res = 10
		for (let i = 0; i < points.length; i++) {
			let ant = this.getPointLin(i)
			for (let j = 1; j <= res; j++) {
				const act = this.getPointLin(i + j / res)
				this.length += Math.hypot(act.x - ant.x, act.y - ant.y)
				ant = act
			}
		}
	}

	getPointLin(v: number): Vec {
		const ps = this.points.length
		const w = v % ps
		const ind = Math.floor(w)
		const m = w % 1
		const p1 = this.points[(ind - 1 + ps) % ps]
		const p2 = this.points[(ind + ps) % ps]
		const p3 = this.points[(ind + 1 + ps) % ps]
		const p4 = this.points[(ind + 2 + ps) % ps]
		return {
			x: curvePoint(p1.x, p2.x, p3.x, p4.x, m),
			y: curvePoint(p1.y, p2.y, p3.y, p4.y, m),
		}
	}

	getCenter(): Vec {
		let x = 0
		let y = 0
		for (const point of this.points) {
			x += point.x
			y += point.y
		}
		return { x: x / this.points.length, y: y / this.points.length }
	}
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Blobs overlap in draw order, all at z = 0
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		p.background(getRandomColor(p, colors))
		p.push()
		// Keep Processing's top-left origin
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()

		// The Processing sketch was 960 x 960 with 400 blobs
		const span = p.min(p.width, p.height)
		const unit = span / 960
		const count = p.round((400 * p.width * p.height) / (span * span))

		for (let j = 0; j < count; j++) {
			const ss = span * p.random(0.02, 0.2)
			const cc = 3
			const points: Vec[] = []
			for (let i = 0; i < cc; i++) {
				points.push({ x: p.random(-ss, ss), y: p.random(-ss, ss) })
			}
			const spline = new Spline(points)

			p.push()
			p.translate(p.random(p.width), p.random(p.height))
			const amp = p.random(0.6) * p.random(1)

			const center = spline.getCenter()
			const dd = 1.4
			const len = p.max(3, p.floor(spline.length / unit))
			const at = (i: number): Vec => spline.getPointLin(p.map(i, 0, len, 0, cc))
			const grow = (v: Vec): Vec => ({
				x: (v.x - center.x) * dd + center.x,
				y: (v.y - center.y) * dd + center.y,
			})

			// Soft shadow: transparent rim fading to the center
			p.beginShape(p.TRIANGLES)
			for (let i = 0; i < len; i++) {
				const p1 = grow(at(i))
				const p2 = grow(at(i + 1))
				p.fill(0, 0)
				p.vertex(p1.x, p1.y)
				p.vertex(p2.x, p2.y)
				p.fill(0, 40)
				p.vertex(center.x, center.y)
			}
			p.endShape()

			const col = p.random(colors.length)
			const ccol = col + p.random(-0.5, 0.5)
			const centerColor = getInterpolatedColor(p, colors, ccol)
			p.beginShape(p.TRIANGLES)
			for (let i = 0; i < len; i++) {
				const p1 = at(i)
				const p2 = at(i + 1)
				p.fill(
					getInterpolatedColor(
						p,
						colors,
						col + p.cos(p.map(i, 0, len, 0, p.TWO_PI)) * amp,
					),
				)
				p.vertex(p1.x, p1.y)
				p.fill(
					getInterpolatedColor(
						p,
						colors,
						col + p.cos(p.map(i + 1, 0, len, 0, p.TWO_PI)) * amp,
					),
				)
				p.vertex(p2.x, p2.y)
				p.fill(centerColor)
				p.vertex(center.x, center.y)
			}
			p.endShape()
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "blobs",
	})
}

new p5(sketch)
