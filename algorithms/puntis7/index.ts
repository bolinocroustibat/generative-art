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

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const rgba = (c: Rgb, a: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(255, a)) / 255})`

	const polygon = (pts: Vec[]): void => {
		ctx.beginPath()
		ctx.moveTo(pts[0].x, pts[0].y)
		for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y)
		ctx.closePath()
	}

	const fillShape = (pts: Vec[], c: Rgb, a = 255): void => {
		polygon(pts)
		ctx.fillStyle = rgba(c, a)
		ctx.fill()
	}

	const strokeShape = (pts: Vec[], c: Rgb, a: number): void => {
		polygon(pts)
		ctx.strokeStyle = rgba(c, a)
		ctx.lineWidth = 1
		ctx.stroke()
	}

	// Fills a polygon whose vertex alphas vary linearly (a triangle or a parallelogram),
	// like Processing interpolates per-vertex fills: one linear gradient is exact
	const fillAffine = (pts: Vec[], c: Rgb, alphas: number[]): void => {
		const a = pts[0]
		const fa = Math.max(0, Math.min(255, alphas[0]))
		const fb = Math.max(0, Math.min(255, alphas[1]))
		const fc = Math.max(0, Math.min(255, alphas[2]))
		const e1x = pts[1].x - a.x
		const e1y = pts[1].y - a.y
		const e2x = pts[2].x - a.x
		const e2y = pts[2].y - a.y
		const det = e1x * e2y - e1y * e2x
		polygon(pts)
		if (Math.abs(det) < 1e-9) {
			ctx.fillStyle = rgba(c, (fa + fb + fc) / 3)
			ctx.fill()
			return
		}
		const gx = ((fb - fa) * e2y - e1y * (fc - fa)) / det
		const gy = (e1x * (fc - fa) - (fb - fa) * e2x) / det
		const g2 = gx * gx + gy * gy
		let fmin = Number.POSITIVE_INFINITY
		let fmax = Number.NEGATIVE_INFINITY
		for (const q of pts) {
			const f = fa + gx * (q.x - a.x) + gy * (q.y - a.y)
			fmin = Math.min(fmin, f)
			fmax = Math.max(fmax, f)
		}
		if (g2 < 1e-12 || fmax - fmin < 1e-6) {
			ctx.fillStyle = rgba(c, fa)
			ctx.fill()
			return
		}
		const gradient = ctx.createLinearGradient(
			a.x + ((fmin - fa) * gx) / g2,
			a.y + ((fmin - fa) * gy) / g2,
			a.x + ((fmax - fa) * gx) / g2,
			a.y + ((fmax - fa) * gy) / g2,
		)
		gradient.addColorStop(0, rgba(c, fmin))
		gradient.addColorStop(1, rgba(c, fmax))
		ctx.fillStyle = gradient
		ctx.fill()
	}

	// A triangle with one color per vertex under ADD blending: the three
	// vertex contributions add up, so each is drawn as its own gradient
	const addTriangle = (t: Tri, cols: Rgb[], alphas: number[]): void => {
		for (let i = 0; i < 3; i++) {
			fillAffine(
				t,
				cols[i],
				alphas.map((a, k) => (k === i ? a : 0)),
			)
		}
	}

	const triArea = ([p1, p2, p3]: Tri): number => {
		const d1 = p.dist(p1.x, p1.y, p2.x, p2.y)
		const d2 = p.dist(p2.x, p2.y, p3.x, p3.y)
		const d3 = p.dist(p3.x, p3.y, p1.x, p1.y)
		const s = (d1 + d2 + d3) * (-d1 + d2 + d3) * (d1 - d2 + d3) * (d1 + d2 - d3)
		return Math.sqrt(Math.max(0, s)) / 4
	}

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

	const pointsCir = (cc: number, x: number, y: number, s: number): Vec[] => {
		const r = s * 0.5
		const aux: Vec[] = []
		for (let i = 0; i < cc; i++) {
			const rr = r * Math.sqrt(p.random(1))
			const aa = p.random(p.TAU)
			aux.push({ x: x + Math.cos(aa) * rr, y: y + Math.sin(aa) * rr })
		}
		return aux
	}

	// Stipple of black and white points, denser toward the first vertex.
	// Returns the last point gray (-1 if none): Processing keeps it as the stroke
	const stipple = (t: Tri, density: number): number => {
		const [p1, p2, p3] = t
		let last = -1
		const area = triArea(t)
		for (let j = 0; j < area * density; j++) {
			let r1 = p.random(0.1, 1) * p.random(1) * p.random(0.5, 1)
			const dd = p.floor(p.random(0, 2))
			const r2 = p.random(dd * 0.8, 1) * p.random(0.4, 1)
			const v = p.floor(r1 * 2) * 255
			r1 = p.random(1)
			const s1 = Math.sqrt(r1)
			const x = p1.x * (1 - s1) + p2.x * (1 - r2) * s1 + p3.x * r2 * s1
			const y = p1.y * (1 - s1) + p2.y * (1 - r2) * s1 + p3.y * r2 * s1
			point(x, y, [v, v, v], 40)
			last = v
		}
		return last
	}

	// arc2 with a full turn: a ring from radius s1/2 (alpha alp1) to s2/2 (alpha alp2)
	const ring = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		c: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		if (!(outer > 0)) return
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(c, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(c, r1 < r2 ? alp2 : alp1))
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, p.TAU)
		if (inner > 0) ctx.arc(x, y, inner, 0, p.TAU, true)
		ctx.fillStyle = gradient
		ctx.fill()
	}

	const white: Rgb = [255, 255, 255]
	const black: Rgb = [0, 0, 0]
	const light: Rgb = [240, 240, 240]

	const rock = (xx: number, yy: number, s: number): void => {
		const tris = triangulate(pointsCir(30, xx, yy, s))
		const r = s * 0.5
		p.random(0.01)
		p.random(1000)
		// Faces and stipple first, then the per-vertex gradients on top
		const gradients: (() => void)[] = []
		let strokeGray = -1
		for (const t of tris) {
			fillShape(t, rcol())
			strokeShape(t, white, 20)
			const last = stipple(t, 1.8)
			if (last >= 0) strokeGray = last
			const edge: [Rgb, number] =
				strokeGray < 0
					? [white, 20]
					: [[strokeGray, strokeGray, strokeGray], 40]

			const ma = p.random(0.5)
			const cols: Rgb[] = []
			const adds: number[] = []
			for (let k = 0; k < 3; k++) {
				cols.push(rcol())
				adds.push(p.random(230, 255) * ma)
			}
			// Darker away from a light coming from the upper right
			const cx = xx + r * 0.5
			const cy = yy - r * 0.3
			const shade = t.map((q) => (p.dist(cx, cy, q.x, q.y) / r) ** 2 * 60)
			gradients.push(() => {
				ctx.globalCompositeOperation = "lighter"
				addTriangle(t, cols, adds)
				strokeShape(t, edge[0], edge[1])
				ctx.globalCompositeOperation = "source-over"
				fillAffine(t, black, shade)
				strokeShape(t, edge[0], edge[1])
			})
		}
		flushPoints()
		for (const draw of gradients) draw()
	}

	const circle = (x: number, y: number, d: number): void => {
		ctx.beginPath()
		ctx.arc(x, y, d / 2, 0, p.TAU)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		// The Processing sketch was 960 x 960: draw that square, centered
		const unit = p.min(p.width, p.height) / 960
		const width = 960

		ctx.save()
		ctx.translate((p.width - width * unit) / 2, (p.height - width * unit) / 2)
		ctx.scale(unit, unit)
		ctx.globalCompositeOperation = "source-over"
		ctx.lineCap = "round"

		type Quad = { x: number; y: number; z: number }
		const quads: Quad[] = [{ x: 10, y: 10, z: width - 20 }]
		const sub = p.floor(p.random(100) * p.random(1))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(quads.length))
			const q = quads[ind]
			const ms = q.z * 0.5
			if (ms < 20) continue
			quads.push({ x: q.x, y: q.y, z: ms })
			quads.push({ x: q.x + ms, y: q.y, z: ms })
			quads.push({ x: q.x + ms, y: q.y + ms, z: ms })
			quads.push({ x: q.x, y: q.y + ms, z: ms })
			quads.splice(ind, 1)
		}

		for (const q of quads) {
			const cx = q.x + q.z * 0.5
			const cy = q.y + q.z * 0.5
			const box: Vec[] = [
				{ x: q.x + 1, y: q.y + 1 },
				{ x: q.x + q.z - 1, y: q.y + 1 },
				{ x: q.x + q.z - 1, y: q.y + q.z - 1 },
				{ x: q.x + 1, y: q.y + q.z - 1 },
			]
			fillShape(box, rcol(), 10)
			strokeShape(box, white, 14)
			fillAffine(
				[
					{ x: q.x + 1, y: q.y + q.z * 0.5 },
					{ x: q.x + q.z - 2, y: q.y + q.z * 0.5 },
					{ x: q.x + q.z - 2, y: q.y + q.z - 2 },
					{ x: q.x + 1, y: q.y + q.z - 2 },
				],
				white,
				[0, 0, 16],
			)

			const cs = q.z / 10
			ctx.strokeStyle = rgba(white, 3)
			ctx.lineWidth = 1
			for (let j = 1; j < 10; j++) {
				circle(cx, cy, cs * j)
				ctx.stroke()
			}

			ring(cx, cy, q.z * 0.1, q.z * 0.8, black, 20, 0)
			rock(cx, cy, q.z * 0.65)

			ring(cx, cy, q.z * 0.9, q.z * 0.8, light, 40, 0)
			circle(cx, cy, q.z * 0.9)
			ctx.strokeStyle = rgba(light, 255)
			ctx.lineWidth = 1
			ctx.stroke()

			ctx.fillStyle = rgba(light, 40)
			ctx.fillRect(cx - 1, cy - 1, 2, 2)

			const ps: Vec[] = []
			const cc = p.floor(p.random(5))
			const ss = q.z * 0.1
			for (let j = 0; j < cc; j++) {
				const a = p.random(p.TAU)
				const d = q.z * Math.sqrt(p.random(1)) * 0.3
				const aux: Vec = { x: cx + Math.cos(a) * d, y: cy + Math.sin(a) * d }
				if (ps.every((o) => p.dist(aux.x, aux.y, o.x, o.y) >= ss * 1.2)) {
					ps.push(aux)
				}
			}

			for (const n of ps) {
				const len = p.dist(cx, cy, n.x, n.y)
				const dx = len > 0 ? (n.x - cx) / len : 0
				const dy = len > 0 ? (n.y - cy) / len : 0
				ctx.strokeStyle = rgba(light, 255)
				ctx.lineWidth = 1
				ctx.beginPath()
				ctx.moveTo(n.x + dx * ss * 0.5, n.y + dy * ss * 0.5)
				ctx.lineTo(cx + dx * q.z * 0.45, cy + dy * q.z * 0.45)
				ctx.stroke()
				circle(n.x, n.y, ss)
				ctx.stroke()
				ring(n.x, n.y, ss, ss * 2.6, white, 30, 0)
			}
		}

		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "puntis7",
	})
}

new p5(sketch)
