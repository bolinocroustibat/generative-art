import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Vec = { x: number; y: number }
type Tri = [Vec, Vec, Vec]

// Bowyer-Watson Delaunay triangulation
const triangulate = (vertices: Vec[]): Tri[] => {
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
	type Face = { t: [number, number, number]; x: number; y: number; r2: number }
	const face = (t: [number, number, number]): Face => {
		const a = pts[t[0]]
		const b = pts[t[1]]
		const c = pts[t[2]]
		const dd = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y))
		if (Math.abs(dd) < 1e-12) {
			return { t, x: a.x, y: a.y, r2: Number.POSITIVE_INFINITY }
		}
		const a2 = a.x * a.x + a.y * a.y
		const b2 = b.x * b.x + b.y * b.y
		const c2 = c.x * c.x + c.y * c.y
		const x = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / dd
		const y = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / dd
		return { t, x, y, r2: (a.x - x) ** 2 + (a.y - y) ** 2 }
	}
	let faces: Face[] = [face([n, n + 1, n + 2])]
	for (let i = 0; i < n; i++) {
		const v = pts[i]
		const kept: Face[] = []
		const edges = new Map<number, [number, number]>()
		for (const f of faces) {
			if ((v.x - f.x) ** 2 + (v.y - f.y) ** 2 < f.r2) {
				for (let k = 0; k < 3; k++) {
					const e1 = f.t[k]
					const e2 = f.t[(k + 1) % 3]
					const key = e1 < e2 ? e1 * 100000 + e2 : e2 * 100000 + e1
					if (edges.has(key)) edges.delete(key)
					else edges.set(key, [e1, e2])
				}
			} else {
				kept.push(f)
			}
		}
		for (const [e1, e2] of edges.values()) kept.push(face([e1, e2, i]))
		faces = kept
	}
	return faces
		.filter((f) => f.t[0] < n && f.t[1] < n && f.t[2] < n)
		.map((f): Tri => [pts[f.t[0]], pts[f.t[1]], pts[f.t[2]]])
}

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [
				Math.round(p.red(c)),
				Math.round(p.green(c)),
				Math.round(p.blue(c)),
			]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	// Processing's random(low, high) returns low when high <= low
	const rnd = (low: number, high: number): number =>
		low >= high ? low : p.random(low, high)

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	// Processing point() calls, buffered and then written straight into the pixels:
	// millions of fillRect calls would block the page for seconds
	let pointX: number[] = []
	let pointY: number[] = []
	let pointColor: number[] = []

	const point = (x: number, y: number, c: Rgb, a: number): void => {
		pointX.push(x)
		pointY.push(y)
		pointColor.push(
			((Math.round(Math.max(0, Math.min(255, a))) << 24) |
				(c[0] << 16) |
				(c[1] << 8) |
				c[2]) >>>
				0,
		)
	}

	const flushPoints = (): void => {
		const count = pointX.length
		if (count === 0) return
		// Only scale and translation are used, so a point maps to an axis-aligned square
		const m = ctx.getTransform()
		const size = m.a
		const half = size * 0.5
		let minX = Number.POSITIVE_INFINITY
		let minY = Number.POSITIVE_INFINITY
		let maxX = Number.NEGATIVE_INFINITY
		let maxY = Number.NEGATIVE_INFINITY
		for (let i = 0; i < count; i++) {
			const x = m.a * pointX[i] + m.e
			const y = m.d * pointY[i] + m.f
			if (x < minX) minX = x
			if (x > maxX) maxX = x
			if (y < minY) minY = y
			if (y > maxY) maxY = y
		}
		const bx = Math.max(0, Math.floor(minX - half))
		const by = Math.max(0, Math.floor(minY - half))
		const ex = Math.min(ctx.canvas.width, Math.ceil(maxX + half))
		const ey = Math.min(ctx.canvas.height, Math.ceil(maxY + half))
		if (ex > bx && ey > by) {
			const image = ctx.getImageData(bx, by, ex - bx, ey - by)
			const data = image.data
			const w = image.width
			const h = image.height
			for (let i = 0; i < count; i++) {
				const cx = m.a * pointX[i] + m.e - bx
				const cy = m.d * pointY[i] + m.f - by
				const x0 = cx - half
				const x1 = cx + half
				const y0 = cy - half
				const y1 = cy + half
				const col = pointColor[i]
				const alpha = (col >>> 24) / 255
				const r = (col >> 16) & 255
				const g = (col >> 8) & 255
				const b = col & 255
				const ix1 = Math.min(w - 1, Math.ceil(x1) - 1)
				const iy1 = Math.min(h - 1, Math.ceil(y1) - 1)
				for (let py = Math.max(0, Math.floor(y0)); py <= iy1; py++) {
					const cover = Math.min(y1, py + 1) - Math.max(y0, py)
					for (let px = Math.max(0, Math.floor(x0)); px <= ix1; px++) {
						const k = alpha * cover * (Math.min(x1, px + 1) - Math.max(x0, px))
						const idx = (py * w + px) * 4
						data[idx] += (r - data[idx]) * k
						data[idx + 1] += (g - data[idx + 1]) * k
						data[idx + 2] += (b - data[idx + 2]) * k
					}
				}
			}
			ctx.putImageData(image, bx, by)
		}
		pointX = []
		pointY = []
		pointColor = []
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)

		// The Processing sketch was 960 x 960: draw in that unit
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit

		ctx.save()
		ctx.scale(unit, unit)

		const bb = 200
		const cc = p.floor(rnd(80, 1200 * p.random(1)) * p.random(1))
		const points: Vec[] = []
		for (let i = 0; i < cc; i++) {
			points.push({
				x: p.random(-bb, width + bb),
				y: p.random(-bb, height + bb),
			})
		}
		const tris = triangulate(points)

		for (const [p1, p2, p3] of tris) {
			const d1 = p.dist(p1.x, p1.y, p2.x, p2.y)
			const d2 = p.dist(p2.x, p2.y, p3.x, p3.y)
			const d3 = p.dist(p3.x, p3.y, p1.x, p1.y)
			const area =
				Math.sqrt(
					Math.max(
						0,
						(d1 + d2 + d3) * (-d1 + d2 + d3) * (d1 - d2 + d3) * (d1 + d2 - d3),
					),
				) / 4

			const col = rcol()
			for (let j = 0; j < area * 1.1; j++) {
				const r1 = p.random(1) * p.random(1)
				const r2 = p.random(1)
				const s1 = Math.sqrt(r1)
				const x = p1.x * (1 - s1) + p2.x * (1 - r2) * s1 + p3.x * r2 * s1
				const y = p1.y * (1 - s1) + p2.y * (1 - r2) * s1 + p3.y * r2 * s1
				point(x, y, col, 90)
			}
		}
		flushPoints()

		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "puntis2",
	})
}

new p5(sketch)
