import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Vec = { x: number; y: number }

// Cactus greens of the original; the background comes from the palette
const CACTUS = ["#37493E", "#3C4A2D", "#17240F"]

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

const clamp = (v: number, lo: number, hi: number): number =>
	Math.min(hi, Math.max(lo, v))

// Open spline through its control points, walked by arc length
class Spline {
	points: Vec[]
	dists: number[] = []
	length = 0

	constructor(points: Vec[]) {
		this.points = points
		const res = 10
		for (let i = 0; i <= points.length; i++) {
			let ndis = 0
			let ant = this.getPointLin(i)
			for (let j = 1; j <= res; j++) {
				const act = this.getPointLin(i + j / res)
				ndis += Math.hypot(act.x - ant.x, act.y - ant.y)
				ant = act
			}
			this.dists[i] = this.length
			if (points.length !== i) this.length += ndis
		}
	}

	getPointLin(v: number): Vec {
		const w = clamp(v, 0, this.points.length)
		return this.calculatePoint(Math.floor(w), w % 1)
	}

	getPoint(v: number): Vec {
		const d = clamp(v, 0, 1) * this.length
		let ind = 0
		let antLen = this.dists[ind]
		let actLen = this.dists[ind + 1]
		while (actLen < d && ind < this.points.length - 1) {
			ind++
			antLen = actLen
			actLen = this.dists[ind + 1]
		}
		const m = actLen > antLen ? (d - antLen) / (actLen - antLen) : 0
		return this.calculatePoint(ind, m)
	}

	getAngle(v: number): number {
		const dir = this.getDir(clamp(v, 0, 1))
		return Math.atan2(dir.y, dir.x)
	}

	calculatePoint(ind: number, m: number): Vec {
		const ps = this.points.length
		const p1 = this.points[clamp(ind - 1, 0, ps - 1)]
		const p2 = this.points[clamp(ind, 0, ps - 1)]
		const p3 = this.points[clamp(ind + 1, 0, ps - 1)]
		const p4 = this.points[clamp(ind + 2, 0, ps - 1)]
		return {
			x: curvePoint(p1.x, p2.x, p3.x, p4.x, m),
			y: curvePoint(p1.y, p2.y, p3.y, p4.y, m),
		}
	}

	getDir(v: number): Vec {
		const normalize = (a: Vec): Vec => {
			const m = Math.hypot(a.x, a.y)
			return m > 0 ? { x: a.x / m, y: a.y / m } : { x: 0, y: 0 }
		}
		const act = this.getPoint(v)
		const b = this.getPoint(clamp(v - 0.001, 0, 1))
		const f = this.getPoint(clamp(v + 0.001, 0, 1))
		const p1 = normalize({ x: act.x - b.x, y: act.y - b.y })
		const p2 = normalize({ x: f.x - act.x, y: f.y - act.y })
		return normalize({ x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 })
	}
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	// The Processing sketch was 720 x 720
	let unit = 1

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
		// Flat shapes overlap in draw order, all at z = 0
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		p.background(getRandomColor(p, colors))
		p.push()
		// Keep Processing's top-left origin
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()
		unit = p.height / 720

		// 50 cacti on the square original, same spacing on wider canvases
		const cc = p.max(1, p.round((50 * p.width) / p.height))
		for (let i = 0; i < cc; i++) {
			const s = p.map(i, 0, cc, 0.2, 1) * 0.6 * p.height
			const y = p.map(i, 0, cc, 0, 1) ** 2 * 1.8
			const x = p.width * p.random(-0.1, 1.1)
			cactus(x, p.height * y, s * p.random(0.9, 1))
		}
		p.pop()
	}

	const cactus = (x: number, y: number, ss: number): void => {
		const aaa = p.PI * p.random(1.48, 1.52)
		const x1 = x
		const y1 = y
		const x2 = x + p.cos(aaa) * ss
		const y2 = y + p.sin(aaa) * ss
		const r = ss * 0.12 * 0.5

		const ang = p.random(p.TWO_PI)
		const dis = p.dist(x1, y1, x2, y2) * p.random(0.04)
		const cx = p.lerp(x1, x2, 0.5) + p.cos(ang) * dis
		const cy = p.lerp(y1, y2, 0.5) + p.sin(ang) * dis
		const spline = new Spline([
			{ x: x1, y: y1 },
			{ x: cx, y: cy },
			{ x: x2, y: y2 },
		])

		const c2 = getRandomColor(p, CACTUS)
		const c1 = p.lerpColor(c2, p.color(0), 0.3)
		const c3 = p.lerpColor(c2, p.color(255), 0.2)

		p.beginShape(p.TRIANGLES)
		const vert = (col: p5.Color, vx: number, vy: number): void => {
			p.fill(col)
			p.vertex(vx, vy)
		}
		// Quad with its first two corners in `edge` and the last two in `mid`
		const quad = (edge: p5.Color, mid: p5.Color, q: Vec[]): void => {
			vert(edge, q[0].x, q[0].y)
			vert(edge, q[1].x, q[1].y)
			vert(mid, q[2].x, q[2].y)
			vert(edge, q[0].x, q[0].y)
			vert(mid, q[2].x, q[2].y)
			vert(mid, q[3].x, q[3].y)
		}

		// Body: a dark and a light half on each side of the spine
		const cc = p.floor(spline.length / (40 * unit))
		for (let i = 0; i < cc; i++) {
			const v1 = p.map(i, 0, cc, 0, 1)
			const v2 = p.map(i + 1, 0, cc, 0, 1)
			const p1 = spline.getPoint(v1)
			const p2 = spline.getPoint(v2)
			const a1 = spline.getAngle(v1) - p.HALF_PI
			let a2 = spline.getAngle(v2) - p.HALF_PI
			if (i === cc - 1) a2 += p.PI
			quad(c1, c2, [
				{ x: p1.x + p.cos(a1) * r, y: p1.y + p.sin(a1) * r },
				{ x: p2.x + p.cos(a2) * r, y: p2.y + p.sin(a2) * r },
				p2,
				p1,
			])
			quad(c3, c2, [
				{ x: p1.x + p.cos(a1 + p.PI) * r, y: p1.y + p.sin(a1 + p.PI) * r },
				{ x: p2.x + p.cos(a2 + p.PI) * r, y: p2.y + p.sin(a2 + p.PI) * r },
				p2,
				p1,
			])
		}

		const shade = (v: number): p5.Color =>
			v < 0.5 ? p.lerpColor(c3, c1, p.map(v, 0, 0.5, 0, 1)) : c1

		// Rounded top
		const a1 = spline.getAngle(0) + p.HALF_PI
		const a2 = spline.getAngle(0.99) + p.HALF_PI
		const rc = p.max(1, p.floor((r / unit) * p.PI))
		const da = p.PI / rc
		for (let i = 0; i < rc; i++) {
			const v1 = p.map(i, 0, rc, 0, 1)
			const v2 = p.map(i + 1, 0, rc, 0, 1)
			const aa1 = a2 - da * i + p.PI
			const aa2 = a2 - da * (i + 1) + p.PI
			vert(shade(v1), x2 + p.cos(aa1) * r, y2 + p.sin(aa1) * r)
			vert(shade(v2), x2 + p.cos(aa2) * r, y2 + p.sin(aa2) * r)
			vert(c2, x2, y2)
		}

		// Flattened base
		for (let i = 0; i <= rc; i++) {
			const v1 = p.map(i, 0, rc, 1, 0)
			const v2 = p.map(i + 1, 0, rc, 1, 0)
			const aa1 = a1 - da * i + p.PI
			const aa2 = a1 - da * (i + 1) + p.PI
			const amp1 = p.map(p.abs(i - rc * 0.5), 0, rc * 0.5, 0.8, 1) ** 0.8
			const amp2 = p.map(p.abs(i + 1 - rc * 0.5), 0, rc * 0.5, 0.8, 1) ** 0.8
			vert(shade(v1), x1 + p.cos(aa1) * r, y1 + p.sin(aa1) * r * amp1)
			vert(shade(v2), x1 + p.cos(aa2) * r, y1 + p.sin(aa2) * r * amp2)
			vert(c2, x1, y1)
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cactus2d",
	})
}

new p5(sketch)
