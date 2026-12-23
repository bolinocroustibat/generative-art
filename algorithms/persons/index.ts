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
		// The original picked the background before seeding
		p.randomSeed(seed ^ 0x51a7)
		const back = rcol()

		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(back)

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
		const tries = p.round((grid * 2 * p.width * p.height) / (span * span))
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

		p.stroke(255, 30)
		drawTriangles(persons, triangulate(persons))

		persons.sort((a, b) => Math.trunc(a.y - b.y))

		const heads: Vec[] = []
		const sca = 0.8
		for (const person of persons) {
			const x = person.x
			const y = person.y
			const hh = p.random(0.2, 1)

			p.noStroke()
			p.fill(0, 8)
			p.ellipse(x, y, ss * sca, ss * sca * 0.3)
			p.ellipse(x, y, ss * sca * 1.8, ss * sca * 0.3 * 1.8)

			const c1 = rcolExcept(back)
			const c2 = rcolExcept(back, c1)

			p.fill(c1)
			p.ellipse(x, y - ss * 5 * hh * sca, ss * sca, ss * 6.2 * hh * sca)

			p.fill(c2)
			p.ellipse(x, y - ss * 8.2 * hh * sca, ss * 0.2 * sca, ss * 0.2 * sca)

			const ang = p.random(p.TAU)
			p.stroke(c1)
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

			heads.push({ x, y: y - ss * 8.2 * hh * sca })
		}

		p.stroke(0, 10)
		p.noFill()
		drawTriangles(heads, triangulate(heads))
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "persons",
	})
}

new p5(sketch)
