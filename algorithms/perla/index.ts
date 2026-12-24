import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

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
	let layer: p5.Graphics | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const toRgb = (hex: string): Rgb => {
		const c = p.color(hex)
		return [p.red(c), p.green(c), p.blue(c)]
	}

	const rcol = (): Rgb => toRgb(colors[p.floor(p.random(colors.length))])

	// Palette position v, blended between neighbors like the original getColor(v)
	const getColor = (v: number): Rgb => {
		const n = colors.length
		const pos = Math.abs(v) % n
		return mix(
			toRgb(colors[Math.floor(pos) % n]),
			toRgb(colors[Math.floor(pos + 1) % n]),
			pos % 1,
		)
	}

	const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]

	// Discs need per-vertex colors: everything is drawn on a WebGL layer
	const getLayer = (): p5.Graphics => {
		if (!layer || layer.width !== p.width || layer.height !== p.height) {
			layer?.remove()
			layer = p.createGraphics(p.width, p.height, p.WEBGL)
			layer.pixelDensity(2)
		}
		return layer
	}

	const generate = (): void => {
		// The original picked the background before seeding
		p.randomSeed(seed ^ 0x2f1d)
		const back = rcol()

		p.randomSeed(seed)
		p.noiseSeed(seed)

		const g = getLayer()
		const gl = g.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		g.push()
		g.translate(-p.width / 2, -p.height / 2)
		g.background(back[0], back[1], back[2])

		// The Processing sketch was 960 x 960
		const span = p.min(p.width, p.height)
		const unit = span / 960

		g.noStroke()
		// 1200 planets on a 960 x 960 canvas, same density on any aspect ratio
		const planets = p.round((1200 * p.width * p.height) / (span * span))
		const det1 = p.random(0.01) / unit
		const des1 = p.random(1000)

		const detc1 = (p.random(0.01) * p.random(1) * p.random(1)) / unit
		const desc1 = p.random(1000)
		const detc2 = (p.random(0.01) * p.random(1) * p.random(1)) / unit
		const desc2 = p.random(1000)
		const detc3 = (p.random(0.01) * p.random(1) * p.random(1)) / unit
		const desc3 = p.random(1000)

		const points: { x: number; y: number }[] = []
		const n = colors.length

		p.noiseDetail(1, 0.5)
		for (let i = 0; i < planets; i++) {
			let x = p.random(p.width + 20 * unit)
			let y = p.random(p.height + 20 * unit)
			x -= x % (20 * unit)
			y -= y % (20 * unit)
			const s = p.noise(des1 + x * det1, des1 + y * det1) ** 2.2 * 820
			const r = s * 0.5 * unit
			// Segment count follows the original pixel size, capped: the gradient is the same
			const cc = p.floor(p.min(96, p.max(8, s * p.PI)))
			const da = p.TAU / cc
			const fog = p.map(i, 0, planets, 0, 1)
			const col1 = mix(
				back,
				getColor(p.noise(desc1 + detc1 * x, desc1 + detc1 * y) * 2 * n),
				fog,
			)
			const col2 = mix(
				back,
				getColor(p.noise(desc2 + detc2 * x, desc2 + detc2 * y) * 2 * n),
				fog,
			)
			const col3 = mix(
				back,
				getColor(p.noise(desc3 + detc3 * x, desc3 + detc3 * y) * 2 * n),
				fog,
			)

			const alp = p.map(i, 0, planets, 0, 255)
			g.beginShape(p.TRIANGLES)
			for (let j = 0; j < cc; j++) {
				const ang1 = da * j
				const ang2 = da * j + da
				const e1 = mix(col2, col3, p.abs(p.map(j, 0, cc, 0, 2) - 1))
				const e2 = mix(col2, col3, p.abs(p.map(j + 1, 0, cc, 0, 2) - 1))
				g.fill(col1[0], col1[1], col1[2], alp * 0.8)
				g.vertex(x, y)
				g.fill(e1[0], e1[1], e1[2], alp)
				g.vertex(x + Math.cos(ang1) * r, y + Math.sin(ang1) * r)
				g.fill(e2[0], e2[1], e2[2], alp)
				g.vertex(x + Math.cos(ang2) * r, y + Math.sin(ang2) * r)
			}
			g.endShape()

			let add = true
			for (const o of points) {
				if (p.dist(x, y, o.x, o.y) < unit) {
					add = false
					break
				}
			}
			if (add) points.push({ x, y })
		}

		// Delaunay mesh of the planet centers
		const triangles = triangulate(points)
		g.strokeWeight(unit)
		g.stroke(0, 6)
		g.beginShape(p.TRIANGLES)
		for (const t of triangles) {
			for (const k of t) {
				const c = rcol()
				g.fill(c[0], c[1], c[2], p.random(p.random(80)))
				g.vertex(points[k].x, points[k].y)
			}
		}
		g.endShape()

		for (const o of points) {
			const c = rcol()
			g.fill(c[0], c[1], c[2])
			g.ellipse(o.x, o.y, 3 * unit, 3 * unit)
		}
		g.pop()

		p.clear()
		p.image(g, 0, 0, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "perla",
	})
}

new p5(sketch)
