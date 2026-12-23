import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Vec = { x: number; y: number }

type Triangle = [number, number, number]

type Circumcircle = { x: number; y: number; r2: number }

// Bowyer-Watson Delaunay triangulation, returns vertex indices
const triangulate = (vertices: Vec[]): Triangle[] => {
	if (vertices.length < 3) return []
	let minX = Number.POSITIVE_INFINITY
	let minY = Number.POSITIVE_INFINITY
	let maxX = Number.NEGATIVE_INFINITY
	let maxY = Number.NEGATIVE_INFINITY
	for (const v of vertices) {
		minX = Math.min(minX, v.x)
		minY = Math.min(minY, v.y)
		maxX = Math.max(maxX, v.x)
		maxY = Math.max(maxY, v.y)
	}
	const d = Math.max(maxX - minX, maxY - minY) * 20
	const mx = (minX + maxX) / 2
	const my = (minY + maxY) / 2
	const n = vertices.length
	const pts: Vec[] = [
		...vertices,
		{ x: mx - d, y: my - d },
		{ x: mx + d, y: my - d },
		{ x: mx, y: my + d },
	]

	const circumcircle = (t: Triangle): Circumcircle => {
		const a = pts[t[0]]
		const b = pts[t[1]]
		const c = pts[t[2]]
		const dd = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y))
		if (Math.abs(dd) < 1e-12) {
			return { x: a.x, y: a.y, r2: Number.POSITIVE_INFINITY }
		}
		const a2 = a.x * a.x + a.y * a.y
		const b2 = b.x * b.x + b.y * b.y
		const c2 = c.x * c.x + c.y * c.y
		const x = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / dd
		const y = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / dd
		return { x, y, r2: (a.x - x) ** 2 + (a.y - y) ** 2 }
	}

	let triangles: { t: Triangle; c: Circumcircle }[] = [
		{ t: [n, n + 1, n + 2], c: circumcircle([n, n + 1, n + 2]) },
	]
	for (let i = 0; i < n; i++) {
		const v = pts[i]
		const kept: { t: Triangle; c: Circumcircle }[] = []
		const edges = new Map<string, [number, number]>()
		for (const tri of triangles) {
			if ((v.x - tri.c.x) ** 2 + (v.y - tri.c.y) ** 2 < tri.c.r2) {
				for (let k = 0; k < 3; k++) {
					const e1 = tri.t[k]
					const e2 = tri.t[(k + 1) % 3]
					const key = e1 < e2 ? `${e1},${e2}` : `${e2},${e1}`
					if (edges.has(key)) edges.delete(key)
					else edges.set(key, [e1, e2])
				}
			} else {
				kept.push(tri)
			}
		}
		for (const [e1, e2] of edges.values()) {
			const t: Triangle = [e1, e2, i]
			kept.push({ t, c: circumcircle(t) })
		}
		triangles = kept
	}
	return triangles
		.map((tri) => tri.t)
		.filter((t) => t[0] < n && t[1] < n && t[2] < n)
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

	const rcol = (): string =>
		colors[p.floor(p.random(colors.length))].toUpperCase()

	// Draws a new color until it differs from the excluded ones; gives up on tiny palettes
	const rcolExcept = (...excluded: string[]): string => {
		let col = rcol()
		for (let tries = 0; tries < 100 && excluded.includes(col); tries++) {
			col = rcol()
		}
		return col
	}

	// Processing's curve(): the Catmull-Rom segment between the two middle points, as a Bezier
	const curve = (
		x0: number,
		y0: number,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		x3: number,
		y3: number,
	): void => {
		p.bezier(
			x1,
			y1,
			x1 + (x2 - x0) / 6,
			y1 + (y2 - y0) / 6,
			x2 - (x3 - x1) / 6,
			y2 - (y3 - y1) / 6,
			x2,
			y2,
		)
	}

	const drawTriangles = (points: Vec[], triangles: Triangle[]): void => {
		for (const t of triangles) {
			if (p.random(1) < 0.6) continue
			const a = points[t[0]]
			const b = points[t[1]]
			const c = points[t[2]]
			p.triangle(a.x, a.y, b.x, b.y, c.x, c.y)
		}
	}

	const generate = (): void => {
		// The original picked the background before seeding, never the first palette color
		p.randomSeed(seed ^ 0x51a7)
		const back = rcolExcept(colors[0].toUpperCase())

		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(back)
		p.rectMode(p.CENTER)

		// The Processing sketch was 960 x 960
		const span = p.min(p.width, p.height)
		const unit = span / 960
		p.strokeWeight(unit)

		const grid = p.floor(p.random(40, 60))
		const ss = span / grid

		p.stroke(255, 12)
		for (let i = 0; i * ss <= p.width; i++) p.line(i * ss, 0, i * ss, p.height)
		for (let i = 0; i * ss <= p.height; i++) p.line(p.width, i * ss, 0, i * ss)

		const persons: Vec[] = []
		p.noStroke()
		p.noFill()
		// Same crowd density on any aspect ratio
		const tries = p.round((grid * 1.6 * p.width * p.height) / (span * span))
		for (let i = 0; i < tries; i++) {
			let x = p.random(-p.width * 0.1, p.width * 1.1)
			let y = p.random(-p.height * 0.1, p.height * 1.1)
			x -= x % ss
			y -= y % ss
			let add = true
			for (const other of persons) {
				if (p.dist(x, y, other.x, other.y) < 5 * unit) {
					add = false
					break
				}
			}
			if (add) persons.push({ x, y })
		}

		p.stroke(255, 28)
		drawTriangles(persons, triangulate(persons))

		p.noStroke()
		for (const person of persons) {
			p.fill(rcol())
			p.ellipse(person.x, person.y, 2 * unit, unit)
		}

		persons.sort((a, b) => Math.trunc(a.y - b.y))

		const heads: Vec[] = []
		// The original set a 2 px stroke here; only the first legs get it
		p.strokeWeight(2 * unit)
		for (const person of persons) {
			const x = person.x
			const y = person.y

			let sca = 0.8
			if (p.random(1) < 0.1) sca *= p.random(0.5, 3)
			const hh = p.random(0.2, 1)

			p.noStroke()
			p.fill(0, 8)
			p.ellipse(x, y, ss * sca, ss * sca * 0.3)
			p.ellipse(x, y, ss * sca * 1.8, ss * sca * 0.3 * 1.8)

			const c1 = rcolExcept(back)
			const c2 = rcolExcept(back, c1)
			const pants = rcolExcept(back)

			p.fill(pants)
			p.ellipse(x, y - ss * 5 * hh * sca, ss * sca, ss * 6.2 * hh * sca)

			const ang = p.random(p.TAU)
			p.stroke(pants)
			p.line(
				x + ss * p.cos(ang) * 0.3,
				y,
				x + ss * p.sin(ang) * 0.35,
				y - ss * 5 * hh * sca,
			)
			p.line(
				x + ss * p.cos(ang + p.PI) * 0.3,
				y,
				x + ss * p.sin(ang + p.PI) * 0.35,
				y - ss * 5 * hh * sca,
			)
			p.noStroke()

			const b1 = ss * sca * 0.4
			const b2 = ss * sca * 0.9
			p.fill(c1)
			const ww = ss * sca * p.random(1, 1.2)
			p.rect(
				x,
				y - ss * 5.5 * hh * sca,
				ww,
				ss * 5.2 * hh * sca,
				b1,
				b1,
				b2,
				b2,
			)

			p.fill(c2)
			const hs = p.random(0.9, 1.8)
			p.ellipse(
				x,
				y - ss * 8.2 * hh * sca,
				ss * p.random(0.1, 0.14) * sca * hs,
				ss * 0.12 * sca * hs,
			)

			const handsSize = ss * 0.05 * sca * hs
			const hand1 = {
				x: x + ss * p.random(-2.0, 2.0),
				y: y - ss * hh * sca * p.random(4, 10),
			}
			const hand2 = {
				x: x + ss * p.random(-2.2, 2.2),
				y: y - ss * hh * sca * p.random(2, 8),
			}
			const shoulder1 = { x: x - ww * 0.4, y: y - ss * 7.8 * hh * sca }
			const shoulder2 = { x: x + ww * 0.4, y: y - ss * 7.8 * hh * sca }
			const handDis1 =
				ss * 5.2 * hh * sca - p.dist(hand1.x, hand1.y, shoulder1.x, shoulder1.y)
			const handDis2 =
				ss * 5.2 * hh * sca - p.dist(hand2.x, hand2.y, shoulder2.x, shoulder2.y)

			p.strokeWeight(unit)
			p.noFill()
			p.stroke(c1)
			curve(
				hand1.x,
				hand1.y + handDis1,
				hand1.x,
				hand1.y,
				shoulder1.x,
				shoulder1.y,
				shoulder1.x,
				shoulder1.y + handDis1,
			)
			// The original reuses the first arm's bend for the last control point
			curve(
				hand2.x,
				hand2.y + handDis2,
				hand2.x,
				hand2.y,
				shoulder2.x,
				shoulder2.y,
				shoulder2.x,
				shoulder2.y + handDis1,
			)

			p.noStroke()
			p.fill(c2)
			p.ellipse(hand1.x, hand1.y, handsSize, handsSize)
			p.ellipse(hand2.x, hand2.y, handsSize, handsSize)

			heads.push({ x, y: y - ss * 8.2 * hh * sca })
		}

		p.strokeWeight(unit)
		p.stroke(0, 14)
		p.noFill()
		drawTriangles(heads, triangulate(heads))

		// Rain
		const des = p.random(1000)
		const det = p.random(0.001) / unit
		const rain = p.color("#EAFCFF")
		rain.setAlpha(60)
		p.stroke(rain)
		const drops = p.round((600 * p.width * p.height) / (span * span))
		for (let i = 0; i < drops; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(3, 5) * unit
			const a = p.noise(des + x * det, des + y * det) * p.PI
			p.line(x, y, x + p.cos(a) * s, y + p.sin(a) * s)
			p.point(x + p.cos(a) * s, y + p.sin(a) * s)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "persons02",
	})
}

new p5(sketch)
