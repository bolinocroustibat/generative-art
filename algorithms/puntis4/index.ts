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

// The cutout figures from the Processing sketch's data/tipitos folder
const tipitoUrls = Object.values(
	import.meta.glob<string>("../puntis3/tipitos/*.png", {
		eager: true,
		query: "?url",
		import: "default",
	}),
)

const loadTipitos = (): Promise<HTMLImageElement[]> =>
	Promise.all(
		tipitoUrls.map(async (url) => {
			const img = new Image()
			img.src = url
			await img.decode()
			return img
		}),
	)

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let tipitos: HTMLImageElement[] = []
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
		tipitos = await loadTipitos()
		seed = p.floor(p.random(999999))
		generate()
	}

	// Processing's random(low, high) returns low when high <= low
	const rnd = (low: number, high: number): number =>
		low >= high ? low : p.random(low, high)

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const lerpRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]

	const getColor = (value: number): Rgb => {
		const n = colors.length
		const v = Math.abs(value) % n
		return lerpRgb(colors[p.floor(v % n)], colors[p.floor((v + 1) % n)], v % 1)
	}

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

	// Processing tint() on the tipitos cutouts: the figure's alpha filled with one color
	const tintCanvas = document.createElement("canvas")
	const tintContext = tintCanvas.getContext("2d")

	const drawTipito = (
		x: number,
		y: number,
		sca: number,
		tint: () => Rgb,
	): void => {
		const img = tipitos[p.floor(p.random(tipitos.length))]
		const c = tint()
		const w = img.width * sca
		const h = img.height * sca
		if (!tintContext || !(w > 0 && h > 0)) return
		tintCanvas.width = img.width
		tintCanvas.height = img.height
		tintContext.globalCompositeOperation = "source-over"
		tintContext.drawImage(img, 0, 0)
		tintContext.globalCompositeOperation = "source-in"
		tintContext.fillStyle = rgba(c, 255)
		tintContext.fillRect(0, 0, img.width, img.height)
		ctx.drawImage(tintCanvas, x - w / 2, y - h / 2, w, h)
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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		// The Processing sketch was 960 x 960: draw in that unit
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit
		const white: Rgb = [255, 255, 255]

		ctx.save()
		ctx.scale(unit, unit)
		ctx.globalCompositeOperation = "source-over"

		const bb = 200
		const cc = p.floor(rnd(280, 2200 * p.random(1)) * p.random(1))
		const points: Vec[] = []
		for (let i = 0; i < cc; i++) {
			const x = p.random(-bb, width + bb)
			const y = rnd(40, p.random(0.1, 1.4) * p.random(0.1, 1) * height + bb)
			points.push({ x, y })
		}
		const tris = triangulate(points)

		// Faces and stipple first, then the per-vertex gradients on top
		const gradients: (() => void)[] = []
		for (const t of tris) {
			const [p1, p2, p3] = t
			fillShape(t, rcol())
			strokeShape(t, white, 10)

			const area = triArea(t)
			for (let j = 0; j < area * 2.1; j++) {
				let r1 = p.random(0.1, 1) * p.random(1) * p.random(0.5, 1)
				const dd = p.floor(p.random(0, 2))
				const r2 = p.random(dd * 0.8, 1) * p.random(0.4, 1)
				const v = p.floor(r1 * 2) * 255
				r1 = p.random(1)
				const s1 = Math.sqrt(r1)
				const x = p1.x * (1 - s1) + p2.x * (1 - r2) * s1 + p3.x * r2 * s1
				const y = p1.y * (1 - s1) + p2.y * (1 - r2) * s1 + p3.y * r2 * s1
				point(x, y, [v, v, v], 40)
			}

			const det = p.random(0.01)
			const des = p.random(1000)
			const col = rcol()
			const alphas = t.map(
				(q) => p.noise(des + q.x * det, des + q.x * det) * 255,
			)
			gradients.push(() => {
				fillAffine(t, col, alphas)
				strokeShape(t, white, 10)
			})
		}
		flushPoints()
		for (const draw of gradients) draw()

		rcol()
		const det = p.random(0.01)
		p.random(100)

		for (let i = 0; i < 200; i++) {
			const x = p.random(width)
			const y = 44 + p.random(height) * p.random(0.4, 1) * p.random(1)
			const sca = p.map(y, 0, height, 0.1, 1) ** 1.1 * 0.22
			const ss = p.random(20) * sca * 12
			rcol()
			const c = rcol()
			const a = p.random(140, 255)
			const top = x + ss * p.random(-0.08, 0.08)
			fillShape(
				[
					{ x: x - ss * 0.1, y },
					{ x: top, y: y - ss },
					{ x: x + ss * 0.1, y },
				],
				c,
				a,
			)
		}

		const det2 = p.random(0.06)
		const des2 = p.random(10000)
		for (let i = 0; i < 80000; i++) {
			const x = p.random(width)
			let y = p.random(height)
			const dc = p.noise(des2 + x * det2, des2 + y * det2) * colors.length * 2
			y = 80 + y * p.random(0.4, 1) * p.random(1)
			if (p.noise(det + x * det, det + y * det) < 0.6) continue
			const sca = p.map(y, 0, height, 0.1, 1) ** 1.1 * 0.22
			const ss = p.random(20) * sca * p.random(12)
			const dv = p.map(y, 0, height, 0, 1)
			const c1 = getColor(p.random(colors.length))
			const c = lerpRgb(c1, getColor(dc), (1 - dv) ** 2 * 0.2)
			const top = x + ss * p.random(-0.08, 0.08)
			fillShape(
				[
					{ x: x - ss * 0.1, y },
					{ x: top, y: y - ss },
					{ x: x + ss * 0.1, y },
				],
				c,
			)
		}

		for (let i = 0; i < p.random(8); i++) {
			const x = p.random(width)
			const y = 50 + p.random(height) * p.random(0.4, 1) * p.random(0.2, 1)
			const sca = p.map(y, 0, height, 0.1, 1) ** 1.1 * 0.22
			const ss = p.random(12, 20) * sca * 8
			const dv = p.map(y, 0, height, 0, 1)
			rcol()
			const wall = lerpRgb(
				rcol(),
				[0, 0, 0],
				Math.max(0.2, 0.4 - dv * 0.4) ** 2,
			)
			ctx.fillStyle = rgba(wall, (1 + dv * 0.2) * 255)
			ctx.fillRect(x - ss, y - ss, ss * 2, ss)

			fillShape(
				[
					{ x: x - ss * 1.1, y: y - ss * 0.9 },
					{ x: x - ss * 1.1, y: y - ss },
					{ x, y: y - ss * 1.2 },
					{ x: x + ss * 1.1, y: y - ss },
					{ x: x + ss * 1.1, y: y - ss * 0.9 },
				],
				rcol(),
			)

			ctx.fillStyle = rgba(rcol(), 255)
			ctx.fillRect(x - ss * 0.15, y - ss * 0.6, ss * 0.3, ss * 0.6)
			ctx.fillStyle = rgba(rcol(), 255)
			ctx.fillRect(x - ss * 0.25, y - ss * 0.2, ss * 0.1, ss * 0.2)
			ctx.fillRect(x + ss * 0.15, y - ss * 0.2, ss * 0.1, ss * 0.2)
		}

		for (let i = 0; i < 18; i++) {
			const x = p.random(width)
			const y = p.random(40, height) * p.random(0.4, 1)
			const sca = p.map(y, 0, height, 0.1, 1) ** 1.2 * 0.22
			drawTipito(x, y, sca, rcol)
		}

		if (tris.length > 0) {
			const pro = p.random(0.3)
			for (let i = 0; i < tris.length * pro; i++) {
				const t = tris[p.floor(p.random(tris.length))]
				ctx.globalCompositeOperation = "source-over"
				fillShape(t, rcol())
				strokeShape(t, white, 10)

				ctx.globalCompositeOperation = "lighter"
				const cols: Rgb[] = []
				const alphas: number[] = []
				for (let k = 0; k < 3; k++) {
					cols.push(rcol())
					alphas.push(p.random(230, 255))
				}
				addTriangle(t, cols, alphas)
				strokeShape(t, white, 10)
			}
			ctx.globalCompositeOperation = "source-over"
			p.random(0.01)
			const des3 = p.random(1000)
			for (const t of tris) {
				const cx = (t[0].x + t[1].x + t[2].x) / 3
				const cy = (t[0].y + t[1].y + t[2].y) / 3
				const alp =
					255 *
					p.constrain(p.noise(des3 + cx * des3, des3 + cy * des3) - 0.1, 0, 0.6)
				fillShape(t, white, alp)
				strokeShape(t, white, 10)
			}
		}

		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "puntis4",
	})
}

new p5(sketch)
