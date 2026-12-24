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
	// The first picture uses a chosen seed
	let seed = 219798
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		generate()
	}

	const withAlpha = (c: p5.Color | string, alpha: number): p5.Color => {
		const col = typeof c === "string" ? p.color(c) : p.color(c)
		col.setAlpha(alpha)
		return col
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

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
		const seg = Math.ceil(
			Math.min(
				MAX_SEGMENTS,
				Math.max(8, p.TWO_PI * Math.max(r1, r2) ** 2 * 0.25),
			),
		)
		const da = p.TWO_PI / seg
		const c1 = withAlpha(col, alp1)
		const c2 = withAlpha(col, alp2)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < seg; i++) {
			const ang1 = da * i
			const ang2 = da * (i + 1)
			const quad: [number, number, p5.Color][] = [
				[x + Math.cos(ang1) * r1, y + Math.sin(ang1) * r1, c1],
				[x + Math.cos(ang2) * r1, y + Math.sin(ang2) * r1, c1],
				[x + Math.cos(ang2) * r2, y + Math.sin(ang2) * r2, c2],
				[x + Math.cos(ang1) * r2, y + Math.sin(ang1) * r2, c2],
			]
			for (const k of [0, 1, 2, 0, 2, 3]) {
				p.fill(quad[k][2])
				p.vertex(quad[k][0], quad[k][1])
			}
		}
		p.endShape()
	}

	const inTri = (
		p1: Point,
		p2: Point,
		p3: Point,
		r1: number,
		r2: number,
	): { x: number; y: number } => {
		const s1 = Math.sqrt(r1)
		return {
			x: p1.x * (1 - s1) + p2.x * (1 - r2) * s1 + p3.x * r2 * s1,
			y: p1.y * (1 - s1) + p2.y * (1 - r2) * s1 + p3.y * r2 * s1,
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Shapes overlap in draw order, all at z = 0
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		p.background(p.lerpColor(p.color("#1D1D1D"), p.color(0), 0.2))
		p.push()
		// Top-left origin, then the 960 space centered and scaled to cover the canvas
		const unit = Math.max(p.width, p.height) / SPACE
		p.translate(-p.width / 2, -p.height / 2)
		p.translate((p.width - SPACE * unit) / 2, (p.height - SPACE * unit) / 2)
		p.scale(unit)

		const points: Point[] = []
		for (let i = 0; i < 180; i++) {
			let x = SPACE * p.random(-0.2, 1.2)
			let y = SPACE * p.random(-0.2, 1.2)
			x -= x % 6
			y -= y % 6
			const s = SPACE * p.random(0.3)

			let add = true
			for (const other of points) {
				if (p.dist(x, y, other.x, other.y) < (s + other.z) * 0.2) {
					add = false
					i--
					break
				}
			}
			if (add) points.push({ x, y, z: s })
		}

		// Fading triangles, each with an eye at its center
		for (let i = 0; i < 12; i++) {
			const p1 = points[p.floor(p.random(points.length))]
			const p2 = points[p.floor(p.random(points.length))]
			const p3 = points[p.floor(p.random(points.length))]
			const col1 = rcol()
			rcol()
			p.random(-10, 10)
			p.random(-10, 10)

			p.noStroke()
			p.beginShape(p.TRIANGLES)
			p.fill(withAlpha(col1, 0))
			p.vertex(p1.x, p1.y)
			p.fill(withAlpha(col1, p.random(120, 160) * p.random(0.5, 1)))
			p.vertex(p2.x, p2.y)
			p.vertex(p3.x, p3.y)
			p.endShape()

			const c = inTri(p1, p2, p3, 0.5, 0.5)
			const area =
				((p2.x - p1.x) * (p3.y - p1.y) - (p3.x - p1.x) * (p2.y - p1.y)) * 0.5
			const s = area * 0.001 * p.random(0.5, 1) * p.random(1)
			const cornea = rcol()

			ring(c.x, c.y, s, s * 1.6, cornea, 50, 0)
			p.fill(255)
			p.ellipse(c.x, c.y, Math.abs(s), Math.abs(s), 96)
			p.noStroke()
			ring(c.x, c.y, s * 0.92, s, p.color(0), 20, 0)
			const ss = s * p.random(0.5, 0.9)
			p.fill(cornea)
			p.ellipse(c.x, c.y, Math.abs(ss), Math.abs(ss), 96)
			ring(c.x, c.y, ss * 0.9, ss, p.color(0), 0, 50)
			p.fill(10)
			p.ellipse(c.x, c.y, Math.abs(ss) * 0.9, Math.abs(ss) * 0.9, 96)
			p.stroke(255, 20)
		}

		// Delaunay mesh, each triangle fading from one corner
		p.stroke(0, 6)
		p.beginShape(p.TRIANGLES)
		for (const [a, b, c] of triangulatePoints(points)) {
			p.fill(withAlpha(rcol(), p.random(20, 28)))
			p.vertex(a.x, a.y)
			p.fill(withAlpha(rcol(), 0))
			p.vertex(b.x, b.y)
			p.fill(withAlpha(rcol(), 0))
			p.vertex(c.x, c.y)
		}
		p.endShape()

		p.random(1000)
		p.random(0.1)
		const desAng = p.random(1000)
		const detAng = p.random(0.002)

		// A needle and a halo on every point
		p.noStroke()
		for (const pt of points) {
			const s = pt.z * p.random(1)
			const a =
				p.noise(desAng + pt.x * detAng, desAng + pt.y * detAng) * 2 * p.TWO_PI
			p.stroke(255, 20)
			const lx = pt.x + Math.cos(a) * s * 0.5
			const ly = pt.y + Math.sin(a) * s * 0.5
			p.line(pt.x, pt.y, lx, ly)
			p.ellipse(lx, ly, 3, 3)
			p.noStroke()
			p.fill(200, p.random(2, 14))
			p.ellipse(pt.x, pt.y, s, s, 96)
			const col = rcol()
			p.fill(withAlpha(col, 20))
			p.ellipse(pt.x, pt.y, pt.z * 0.12, pt.z * 0.12, 96)
			p.fill(p.lerpColor(col, p.color(0), p.random(0.2)))
			p.ellipse(pt.x, pt.y, pt.z * 0.04, pt.z * 0.04)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pechitos",
	})
}

new p5(sketch)
