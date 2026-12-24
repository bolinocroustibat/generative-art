import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960
const ATTEMPTS = 50000

type Point = { x: number; y: number }
type Box = { minX: number; minY: number; maxX: number; maxY: number }
type Line = {
	p1: Point
	p2: Point
	ss: number
	c1: number
	c2: number
	poly: Point[]
	box: Box
}

// Collision tests from Jeffrey Thompson's "Collision Detection", as in the original
const lineLine = (
	x1: number,
	y1: number,
	x2: number,
	y2: number,
	x3: number,
	y3: number,
	x4: number,
	y4: number,
): boolean => {
	const den = (y4 - y3) * (x2 - x1) - (x4 - x3) * (y2 - y1)
	const uA = ((x4 - x3) * (y1 - y3) - (y4 - y3) * (x1 - x3)) / den
	const uB = ((x2 - x1) * (y1 - y3) - (y2 - y1) * (x1 - x3)) / den
	return uA >= 0 && uA <= 1 && uB >= 0 && uB <= 1
}

const polyLine = (
	vertices: Point[],
	x1: number,
	y1: number,
	x2: number,
	y2: number,
): boolean => {
	for (let current = 0; current < vertices.length; current++) {
		const next = (current + 1) % vertices.length
		const a = vertices[current]
		const b = vertices[next]
		if (lineLine(x1, y1, x2, y2, a.x, a.y, b.x, b.y)) return true
	}
	return false
}

const polyPoint = (vertices: Point[], px: number, py: number): boolean => {
	let collision = false
	for (let current = 0; current < vertices.length; current++) {
		const next = (current + 1) % vertices.length
		const vc = vertices[current]
		const vn = vertices[next]
		if (
			((vc.y > py && vn.y < py) || (vc.y < py && vn.y > py)) &&
			px < ((vn.x - vc.x) * (py - vc.y)) / (vn.y - vc.y) + vc.x
		) {
			collision = !collision
		}
	}
	return collision
}

const polyPoly = (p1: Point[], p2: Point[]): boolean => {
	for (let current = 0; current < p1.length; current++) {
		const next = (current + 1) % p1.length
		const vc = p1[current]
		const vn = p1[next]
		if (polyLine(p2, vc.x, vc.y, vn.x, vn.y)) return true
		if (polyPoint(p1, p2[0].x, p2[0].y)) return true
	}
	return false
}

const boxOf = (poly: Point[]): Box => {
	const xs = poly.map((v) => v.x)
	const ys = poly.map((v) => v.y)
	return {
		minX: Math.min(...xs),
		minY: Math.min(...ys),
		maxX: Math.max(...xs),
		maxY: Math.max(...ys),
	}
}

const boxesOverlap = (a: Box, b: Box): boolean =>
	a.minX <= b.maxX && b.minX <= a.maxX && a.minY <= b.maxY && b.minY <= a.maxY

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (v: number): p5.Color => getInterpolatedColor(p, colors, v)

	const makeLine = (x: number, y: number, s: number, a: number): Line => {
		const ss = s * 0.8
		const dx = p.cos(a) * s * 0.5
		const dy = p.sin(a) * s * 0.5
		const c1 = p.random(colors.length)
		const c2 = c1 + p.random(colors.length * 0.5) * p.random(1)
		const p1 = { x: x - dx, y: y - dy }
		const p2 = { x: x + dx, y: y + dy }

		// The capsule's bounding quad, a little wider than the stroke
		const dx1 = p.cos(a - p.HALF_PI) * ss * 0.55
		const dy1 = p.sin(a - p.HALF_PI) * ss * 0.55
		const dx2 = p.cos(a) * ss * 0.55
		const dy2 = p.sin(a) * ss * 0.55
		const poly = [
			{ x: p1.x + dx1 - dx2, y: p1.y + dy1 - dy2 },
			{ x: p1.x - dx1 - dx2, y: p1.y - dy1 - dy2 },
			{ x: p2.x - dx1 + dx2, y: p2.y - dy1 + dy2 },
			{ x: p2.x + dx1 + dx2, y: p2.y + dy1 + dy2 },
		]
		return { p1, p2, ss, c1, c2, poly, box: boxOf(poly) }
	}

	// A thick line drawn as a row of discs whose color runs along the palette
	const drawLine = (line: Line): void => {
		const { p1, p2, ss, c1, c2 } = line
		const a = p.atan2(p2.y - p1.y, p2.x - p1.x)
		const dx = p.cos(a)
		const dy = p.sin(a)
		const dis = p.dist(p1.x, p1.y, p2.x, p2.y)
		const cc = p.floor(dis + 1)
		const dd = dis / cc
		p.noStroke()
		for (let i = 0; i <= cc; i++) {
			p.fill(getColor(p.map(i, 0, cc, c1, c2)))
			p.ellipse(p1.x + dx * dd * i, p1.y + dy * dd * i, ss, ss)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.resetMatrix()
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		p.scale(unit)
		const width = p.width / unit
		const height = p.height / unit
		p.background(getColor(p.random(colors.length * 2)))

		// Random capsules, each kept only if it touches none of the earlier ones
		const lines: Line[] = []
		for (let i = 0; i < ATTEMPTS; i++) {
			const cx = p.random(width)
			const cy = p.random(height)
			const ss = p.random(5, p.random(100, 600))
			const a = p.random(p.TWO_PI)
			const nl = makeLine(cx, cy, ss, a)

			let add = true
			for (const al of lines) {
				if (!boxesOverlap(nl.box, al.box)) continue
				if (polyPoly(nl.poly, al.poly)) {
					add = false
					break
				}
			}
			if (add) lines.push(nl)
		}

		for (const line of lines) drawLine(line)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "celular",
	})
}

new p5(sketch)
