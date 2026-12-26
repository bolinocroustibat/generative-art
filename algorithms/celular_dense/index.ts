import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960 (P3D, but drawn flat in screen space)
const REF = 960
const ATTEMPTS = 100000

type Vec = { x: number; y: number }

// Collision tests from the original's poly.pde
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
	vertices: Vec[],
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

const polyPoint = (vertices: Vec[], px: number, py: number): boolean => {
	let collision = false
	for (let current = 0; current < vertices.length; current++) {
		const vc = vertices[current]
		const vn = vertices[(current + 1) % vertices.length]
		if (
			((vc.y > py && vn.y < py) || (vc.y < py && vn.y > py)) &&
			px < ((vn.x - vc.x) * (py - vc.y)) / (vn.y - vc.y) + vc.x
		) {
			collision = !collision
		}
	}
	return collision
}

const polyPoly = (p1: Vec[], p2: Vec[]): boolean => {
	for (let current = 0; current < p1.length; current++) {
		const vc = p1[current]
		const vn = p1[(current + 1) % p1.length]
		if (polyLine(p2, vc.x, vc.y, vn.x, vn.y)) return true
		if (polyPoint(p1, p2[0].x, p2[0].y)) return true
	}
	return false
}

type Line = {
	cx: number
	cy: number
	reach: number
	a: number
	ss: number
	p1: Vec
	p2: Vec
	poly: Vec[]
}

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

	const getColor = (v: number): p5.Color => {
		const n = colors.length
		const m = ((v % n) + n) % n
		const c1 = p.color(colors[p.floor(m) % n])
		const c2 = p.color(colors[p.floor(m + 1) % n])
		return p.lerpColor(c1, c2, m % 1)
	}

	// A capsule outline: half a circle at each end of the segment
	const capsule = (l: Line, res: number): Vec[] => {
		const r = l.ss * 0.5
		const aux: Vec[] = []
		const count = res * 2
		for (let i = 0; i < count; i++) {
			const base = i < res ? l.p2 : l.p1
			const ang = l.a + p.map(i, 0, count - 1, -p.PI * 0.5, p.PI * 1.5)
			aux.push({ x: base.x + p.cos(ang) * r, y: base.y + p.sin(ang) * r })
		}
		return aux
	}

	const makeLine = (x: number, y: number, s: number, a: number): Line => {
		const ss = s * 0.8
		const dx = p.cos(a) * s * 0.5
		const dy = p.sin(a) * s * 0.5
		// c1 and c2 of the original, never used
		p.random(colors.length)
		p.random(colors.length * 0.5)
		p.random(1)
		const line: Line = {
			cx: x,
			cy: y,
			reach: s * 0.5 + ss * 0.5,
			a,
			ss,
			p1: { x: x - dx, y: y - dy },
			p2: { x: x + dx, y: y + dy },
			poly: [],
		}
		line.poly = capsule(line, 6)
		return line
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width, p.height) / REF
		const W = p.width / unit
		const H = p.height / unit

		p.background(getColor(p.random(colors.length * 2)))
		p.push()
		p.scale(unit)

		const lines: Line[] = []
		for (let i = 0; i < ATTEMPTS; i++) {
			const cx = p.random(W)
			const cy = p.random(H)
			const ss = p.random(5, p.random(100, 600)) * p.random(0.2, 1)
			const a = p.random(p.TWO_PI)
			const nl = makeLine(cx, cy, ss, a)
			let add = true
			for (const al of lines) {
				// Far apart capsules cannot touch: skip the polygon test
				const reach = nl.reach + al.reach
				const dx = nl.cx - al.cx
				const dy = nl.cy - al.cy
				if (dx * dx + dy * dy > reach * reach) continue
				if (polyPoly(nl.poly, al.poly)) {
					add = false
					break
				}
			}
			if (add) lines.push(nl)
		}

		p.noStroke()
		for (const l of lines) {
			p.fill(getColor(p.random(colors.length)))
			p.beginShape()
			for (const v of capsule(l, 10)) p.vertex(v.x, v.y)
			p.endShape()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "celular_dense",
	})
}

new p5(sketch)
