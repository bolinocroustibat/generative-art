import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960
// Ring segments are capped: past this count a ring looks the same
const MAX_SEGMENTS = 720

type Point = { x: number; y: number; z: number }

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

	const withAlpha = (c: p5.Color | string, alpha: number): p5.Color => {
		const col = typeof c === "string" ? p.color(c) : p.color(c)
		col.setAlpha(alpha)
		return col
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[Math.floor(v % colors.length)])
		const c2 = p.color(colors[Math.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, (v % 1) ** 10.8)
	}

	// Two triangles of a quad, each corner with its own color
	const quad = (vertices: [number, number, p5.Color][]): void => {
		for (const i of [0, 1, 2, 0, 2, 3]) {
			const [x, y, c] = vertices[i]
			p.fill(c)
			p.vertex(x, y)
		}
	}

	// Ring between two ellipses, fading from alp1 on the inner one to alp2 on the outer one
	const ellipseRing = (
		x: number,
		y: number,
		w1: number,
		h1: number,
		w2: number,
		h2: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const cc = Math.min(
			MAX_SEGMENTS,
			Math.trunc(Math.max(2, Math.PI * (Math.max(w1, w2, h1, h2) * 0.25) ** 2)),
		)
		const in1 = withAlpha(col, alp1)
		const in2 = withAlpha(col, alp2)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < cc; i++) {
			const ang1 = p.map(i, 0, cc, 0, p.TWO_PI)
			const ang2 = p.map(i + 1, 0, cc, 0, p.TWO_PI)
			quad([
				[x + Math.cos(ang1) * w1 * 0.5, y + Math.sin(ang1) * h1 * 0.5, in1],
				[x + Math.cos(ang1) * w1 * 0.5, y + Math.sin(ang2) * h1 * 0.5, in1],
				[x + Math.cos(ang2) * w2 * 0.5, y + Math.sin(ang2) * h2 * 0.5, in2],
				[x + Math.cos(ang1) * w2 * 0.5, y + Math.sin(ang1) * h2 * 0.5, in2],
			])
		}
		p.endShape()
	}

	// Ring between two circles, fading from alp1 on the first to alp2 on the second
	const ring = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = Math.min(
			MAX_SEGMENTS,
			Math.trunc(Math.max(2, p.TWO_PI * (Math.max(r1, r2) * 0.06) ** 2)),
		)
		const in1 = withAlpha(col, alp1)
		const in2 = withAlpha(col, alp2)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < cc; i++) {
			const ang1 = p.map(i, 0, cc, 0, p.TWO_PI)
			const ang2 = p.map(i + 1, 0, cc, 0, p.TWO_PI)
			quad([
				[x + Math.cos(ang1) * r1, y + Math.sin(ang1) * r1, in1],
				[x + Math.cos(ang2) * r1, y + Math.sin(ang2) * r1, in1],
				[x + Math.cos(ang2) * r2, y + Math.sin(ang2) * r2, in2],
				[x + Math.cos(ang1) * r2, y + Math.sin(ang1) * r2, in2],
			])
		}
		p.endShape()
	}

	// Horizontal bands from y1 to y2, colored along the palette on each side
	const bands = (
		count: number,
		position: (v: number) => number,
		ic1: number,
		dc1: number,
		ic2: number,
		dc2: number,
	): void => {
		p.noStroke()
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < count; i++) {
			const y1 = position(i / count) * SPACE
			const y2 = position((i + 1) / count) * SPACE
			quad([
				[0, y2, withAlpha(getColor(ic1 + dc1 * (i + 1)), 180)],
				[0, y1, withAlpha(getColor(ic1 + dc1 * i), 180)],
				[SPACE, y1, withAlpha(getColor(ic2 + dc2 * i), 180)],
				[SPACE, y2, withAlpha(getColor(ic2 + dc2 * (i + 1)), 180)],
			])
		}
		p.endShape()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Shapes overlap in draw order, all at z = 0
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		p.background(0, 2, 4)
		p.push()
		// Top-left origin, then the 960 space centered and scaled to cover the canvas
		const unit = Math.max(p.width, p.height) / SPACE
		p.translate(-p.width / 2, -p.height / 2)
		p.translate((p.width - SPACE * unit) / 2, (p.height - SPACE * unit) / 2)
		p.scale(unit)

		const hor = p.random(0.15, 0.3)

		// Hills on the horizon
		p.noStroke()
		for (let i = 0; i < 3; i++) {
			p.fill(rcol())
			const det = p.random(0.01)
			const y = SPACE * hor
			p.beginShape()
			for (let j = 0; j < SPACE; j++) {
				const noi = p.constrain(p.noise(j * det) * 4 - 2, 0, 1) ** 1.4
				const h = SPACE * (-noi * 0.012)
				p.vertex(j, h + y)
			}
			p.vertex(SPACE, y)
			p.vertex(0, y)
			p.endShape()
		}

		const sub = 1000
		const pwr = 4.2

		// Ground, bands getting thicker towards the bottom
		{
			const ic1 = p.random(colors.length)
			const dc1 = p.random(0.1) * p.random(0.4, 1) * hor
			const ic2 = p.random(colors.length)
			const dc2 = p.random(0.1) * p.random(0.4, 1) * hor
			bands(sub, (v) => v ** pwr * (1 - hor) + hor, ic1, dc1, ic2, dc2)
		}

		// Sky, bands getting thicker towards the top
		{
			const ic1 = p.random(colors.length)
			const dc1 = p.random(0.1) * p.random(0.4, 1) * hor * 0.1
			const ic2 = p.random(colors.length)
			const dc2 = p.random(0.1) * p.random(0.4, 1) * hor * 0.1
			bands(sub, (v) => (1 - v ** pwr) * hor, ic1, dc1, ic2, dc2)
		}

		const points: Point[] = []
		for (let i = 0; i < 50; i++) {
			const val = p.random(0, p.random(0.98))
			const xx = SPACE * p.random(1)
			const yy = SPACE * (hor + val * (1 - hor))
			const ss = (0.06 + val ** 1.4) * 120

			let add = true
			for (const other of points) {
				if (p.dist(xx, yy, other.x, other.y) < (ss + other.z) * 0.6) {
					add = false
					break
				}
			}
			if (add) points.push({ x: xx, y: yy, z: ss })
		}

		const tris = triangulatePoints(points)

		p.stroke(255, 10)
		p.noFill()
		for (const [a, b, c] of tris) {
			p.triangle(a.x, a.y, b.x, b.y, c.x, c.y)
		}

		p.noStroke()
		const black = p.color(0)
		const white = p.color(255)
		for (const { x: xx, y: yy, z: ss } of points) {
			ellipseRing(
				xx,
				yy + ss * 0.5,
				0,
				0,
				ss * 1.4,
				ss * 1.4 * 0.2,
				black,
				60,
				0,
			)
			ellipseRing(
				xx,
				yy + ss * 0.5,
				0,
				0,
				ss * 0.8,
				ss * 0.8 * 0.2,
				black,
				90,
				0,
			)
			p.fill(rcol())
			p.ellipse(xx, yy, ss, ss, 96)
			ring(xx, yy, ss, ss * 8, rcol(), 30, 0)
			ring(xx, yy, ss, ss * 2, white, 8, 0)
			ring(xx, yy, ss, ss * 0.6, rcol(), 14, 0)
		}

		// A thin spike from the center of each triangle
		for (const [a, b, c] of tris) {
			const cx = (a.x + b.x + c.x) / 3
			const cy = (a.y + b.y + c.y) / 3
			const ss = p.random(3)
			const r = ss * 0.5
			p.noStroke()

			const ang = p.random(0, p.PI)
			const amp = p.random(200)
			const spike = rcol()
			p.fill(255, 240)
			p.ellipse(cx, cy, ss, ss)
			p.fill(spike)
			p.triangle(
				cx + Math.cos(ang - p.HALF_PI) * r,
				cy + Math.sin(ang - p.HALF_PI) * r,
				cx + Math.cos(ang + p.HALF_PI) * r,
				cy + Math.sin(ang + p.HALF_PI) * r,
				cx + Math.cos(ang) * r * amp,
				cy + Math.sin(ang) * r * amp,
			)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "parapara",
	})
}

new p5(sketch)
