import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
	triangulate,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// Weighted Voronoi relaxation. Sites are scattered over a density field (noise, gradients,
// rings or hard-edged shapes), then moved for a random number of rounds (none to thirty) to
// the density-weighted centroid of their Voronoi cell, computed on a pixel grid with a
// spatial hash: few rounds leave the cells irregular, many make them a regular honeycomb
// whose cell size follows the density. The final cells are exact polygons, from the Delaunay
// triangulation of the sites, clipped to the frame. They are drawn as tiles with joints,
// insets or rounded corners, as stipple dots, or as outlines with a dot at each site, and
// big tiles are sometimes split again by a small relaxed diagram of their own. Colors follow
// the density, the cell area, a palette gradient, a noise field or chance.

type Point = { x: number; y: number }
type Poly = Point[]
type Cell = { site: Point; poly: Poly; area: number; c: Point; d: number }

const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
	a[0] + (b[0] - a[0]) * t,
	a[1] + (b[1] - a[1]) * t,
	a[2] + (b[2] - a[2]) * t,
]
const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
const css = (c: Rgb, a = 1): string =>
	`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a})`

// Color at v (0 to 1) along a ramp through the colors
const ramp = (cols: readonly Rgb[], v: number): Rgb => {
	const n = cols.length
	if (n === 1) return cols[0]
	const t = Math.max(0, Math.min(0.99999, v)) * (n - 1)
	const i = Math.floor(t)
	return mix(cols[i], cols[i + 1], t - i)
}

// Signed area (positive when counter-clockwise in a y-down frame read as y-up)
const signedArea = (poly: Poly): number => {
	let s = 0
	for (let i = 0; i < poly.length; i++) {
		const a = poly[i]
		const b = poly[(i + 1) % poly.length]
		s += a.x * b.y - b.x * a.y
	}
	return s / 2
}

const centroid = (poly: Poly): Point => {
	let cx = 0
	let cy = 0
	let s = 0
	for (let i = 0; i < poly.length; i++) {
		const a = poly[i]
		const b = poly[(i + 1) % poly.length]
		const cross = a.x * b.y - b.x * a.y
		s += cross
		cx += (a.x + b.x) * cross
		cy += (a.y + b.y) * cross
	}
	if (Math.abs(s) < 1e-9) {
		const n = Math.max(1, poly.length)
		return {
			x: poly.reduce((v, q) => v + q.x, 0) / n,
			y: poly.reduce((v, q) => v + q.y, 0) / n,
		}
	}
	return { x: cx / (3 * s), y: cy / (3 * s) }
}

// Keeps the part of a polygon where nx * x + ny * y <= c
const clipHalfPlane = (poly: Poly, nx: number, ny: number, c: number): Poly => {
	const out: Poly = []
	for (let i = 0; i < poly.length; i++) {
		const a = poly[i]
		const b = poly[(i + 1) % poly.length]
		const da = nx * a.x + ny * a.y - c
		const db = nx * b.x + ny * b.y - c
		if (da <= 0) out.push(a)
		if (da <= 0 !== db <= 0) {
			const t = da / (da - db)
			out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
		}
	}
	return out
}

// Clips a polygon to a convex one, each edge of the convex polygon moved inward by inset
const clipConvex = (poly: Poly, convex: Poly, inset: number): Poly => {
	const sign = signedArea(convex) > 0 ? 1 : -1
	let out = poly
	for (let i = 0; i < convex.length && out.length > 2; i++) {
		const a = convex[i]
		const b = convex[(i + 1) % convex.length]
		const ex = b.x - a.x
		const ey = b.y - a.y
		const len = Math.hypot(ex, ey)
		if (len < 1e-9) continue
		// Outward normal of the edge
		const nx = (ey / len) * sign
		const ny = (-ex / len) * sign
		out = clipHalfPlane(out, nx, ny, nx * a.x + ny * a.y - inset)
	}
	return out.length > 2 ? out : []
}

const insetPoly = (poly: Poly, d: number): Poly =>
	d <= 0 ? poly : clipConvex(poly, poly, d)

// Distance from a cell's site to the nearest edge of its polygon
const inRadius = (cell: { site: Point; poly: Poly }): number => {
	let best = Number.POSITIVE_INFINITY
	const { site, poly } = cell
	for (let i = 0; i < poly.length; i++) {
		const a = poly[i]
		const b = poly[(i + 1) % poly.length]
		const ex = b.x - a.x
		const ey = b.y - a.y
		const l2 = ex * ex + ey * ey
		const t =
			l2 > 0
				? Math.max(
						0,
						Math.min(1, ((site.x - a.x) * ex + (site.y - a.y) * ey) / l2),
					)
				: 0
		best = Math.min(
			best,
			Math.hypot(site.x - a.x - ex * t, site.y - a.y - ey * t),
		)
	}
	return best
}

const pointInConvex = (poly: Poly, q: Point): boolean => {
	const sign = signedArea(poly) > 0 ? 1 : -1
	for (let i = 0; i < poly.length; i++) {
		const a = poly[i]
		const b = poly[(i + 1) % poly.length]
		if (((b.x - a.x) * (q.y - a.y) - (b.y - a.y) * (q.x - a.x)) * sign < 0) {
			return false
		}
	}
	return true
}

// Voronoi cells of the sites as polygons: the circumcenters of each site's Delaunay
// triangles in angular order, with a ring of far points closing the outer cells, clipped to
// the convex frame
const voronoi = (sites: Point[], frame: Poly): Poly[] => {
	let minX = Number.POSITIVE_INFINITY
	let minY = Number.POSITIVE_INFINITY
	let maxX = Number.NEGATIVE_INFINITY
	let maxY = Number.NEGATIVE_INFINITY
	for (const q of frame) {
		minX = Math.min(minX, q.x)
		minY = Math.min(minY, q.y)
		maxX = Math.max(maxX, q.x)
		maxY = Math.max(maxY, q.y)
	}
	const cx = (minX + maxX) / 2
	const cy = (minY + maxY) / 2
	const r = Math.hypot(maxX - minX, maxY - minY) * 2 + 1
	const points: Point[] = [...sites]
	for (let k = 0; k < 24; k++) {
		const a = (k / 24) * Math.PI * 2
		points.push({ x: cx + Math.cos(a) * r, y: cy + Math.sin(a) * r })
	}
	const triangles = triangulate(points)
	const centers: Point[] = []
	const around: number[][] = sites.map(() => [])
	triangles.forEach((t, i) => {
		const a = points[t[0]]
		const b = points[t[1]]
		const c = points[t[2]]
		const d = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y))
		if (Math.abs(d) < 1e-12) {
			centers.push({ x: (a.x + b.x + c.x) / 3, y: (a.y + b.y + c.y) / 3 })
		} else {
			const a2 = a.x * a.x + a.y * a.y
			const b2 = b.x * b.x + b.y * b.y
			const c2 = c.x * c.x + c.y * c.y
			centers.push({
				x: (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / d,
				y: (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / d,
			})
		}
		for (const k of t) if (k < sites.length) around[k].push(i)
	})
	return sites.map((s, i) => {
		const list = around[i]
		if (list.length < 3) return []
		const poly = list
			.map((ti) => centers[ti])
			.map((q) => ({ q, a: Math.atan2(q.y - s.y, q.x - s.x) }))
			.sort((u, v) => u.a - v.a)
			.map((e) => e.q)
		return clipConvex(poly, frame, 0)
	})
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D
	let W = 0
	let H = 0
	let unit = 1
	// Relaxation state
	let sites: Point[] = []
	let rounds = 0
	let round = 0
	let gw = 0
	let gh = 0
	let gs = 1
	let grid: Float32Array = new Float32Array(0)
	let densityAt: (x: number, y: number) => number = () => 1
	let stage = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		context.canvas.dataset.done = "false"
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const pick = <T>(items: readonly T[]): T =>
		items[Math.floor(p.random(items.length))]

	const weighted = <T>(items: readonly [T, number][]): T => {
		const total = items.reduce((s, [, w]) => s + w, 0)
		let r = p.random(total)
		for (const [item, w] of items) {
			r -= w
			if (r <= 0) return item
		}
		return items[items.length - 1][0]
	}

	// ---- Density fields, 0 to 1 ----

	const noiseField = (): ((x: number, y: number) => number) => {
		const f = p.random(0.0008, 0.004) / unit
		const warp = p.random(1) < 0.5 ? 0 : p.random(0.5, 2)
		const o = Array.from({ length: 6 }, () => p.random(1000))
		const contrast = p.random(1, 2.5)
		const ridged = p.random(1) < 0.3
		return (x, y) => {
			const nx = x * f
			const ny = y * f
			const wx = warp ? simplexNoise(nx + o[0], ny + o[1]) * warp : 0
			const wy = warp ? simplexNoise(nx + o[2], ny + o[3]) * warp : 0
			let v =
				simplexNoise(nx + wx + o[4], ny + wy + o[5]) +
				simplexNoise(nx * 2.7 + o[5], ny * 2.7 + o[4]) * 0.35
			v /= 1.35
			if (ridged) return Math.max(0, 1 - Math.abs(v) * 2.2 * contrast)
			return Math.max(0, Math.min(1, v * contrast * 0.5 + 0.5))
		}
	}

	const gradientField = (): ((x: number, y: number) => number) => {
		const count = Math.floor(p.random(1, 4))
		const terms: ((x: number, y: number) => number)[] = []
		for (let i = 0; i < count; i++) {
			if (p.random(1) < 0.5) {
				const a = p.random(p.TWO_PI)
				const ca = Math.cos(a)
				const sa = Math.sin(a)
				const len = Math.abs(W * ca) + Math.abs(H * sa)
				terms.push((x, y) => ((x - W / 2) * ca + (y - H / 2) * sa) / len + 0.5)
			} else {
				const cx = p.random(-0.1, 1.1) * W
				const cy = p.random(-0.1, 1.1) * H
				const r = p.random(0.3, 1.1) * Math.hypot(W, H)
				const invert = p.random(1) < 0.4
				terms.push((x, y) => {
					const v = Math.max(0, 1 - Math.hypot(x - cx, y - cy) / r)
					return invert ? 1 - v : v
				})
			}
		}
		const power = p.random(0.8, 3)
		const combine = p.random(1) < 0.5 ? "max" : "product"
		return (x, y) => {
			let v = combine === "max" ? 0 : 1
			for (const t of terms) {
				const tv = Math.max(0, Math.min(1, t(x, y)))
				v = combine === "max" ? Math.max(v, tv) : v * tv
			}
			if (combine === "product") v **= 1 / count
			return v ** power
		}
	}

	const ringField = (): ((x: number, y: number) => number) => {
		const linear = p.random(1) < 0.3
		const cx = p.random(-0.2, 1.2) * W
		const cy = p.random(-0.2, 1.2) * H
		const a = p.random(p.TWO_PI)
		const freq = (p.TWO_PI / (p.random(70, 320) * unit)) * 1
		const amp = p.random(1) < 0.5 ? 0 : p.random(0.5, 3)
		const f = p.random(0.001, 0.003) / unit
		const o = p.random(1000)
		const sharp = p.random(1, 6)
		return (x, y) => {
			const t = linear
				? x * Math.cos(a) + y * Math.sin(a)
				: Math.hypot(x - cx, y - cy)
			const n = amp ? simplexNoise(x * f + o, y * f) * amp : 0
			return (Math.sin(t * freq + n) * 0.5 + 0.5) ** sharp
		}
	}

	const shapeField = (): ((x: number, y: number) => number) => {
		const count = Math.floor(p.random(1, 5))
		const tests: ((x: number, y: number) => boolean)[] = []
		const tilt = p.random(1) < 0.5 ? 0 : p.random(-0.8, 0.8)
		for (let i = 0; i < count; i++) {
			const cx = p.random(0.1, 0.9) * W
			const cy = p.random(0.1, 0.9) * H
			const s = p.random(0.12, 0.45) * H
			const kind = weighted<string>([
				["disc", 2],
				["rect", 2],
				["polygon", 1.5],
				["band", 1],
			])
			if (kind === "disc") {
				const hole = p.random(1) < 0.3 ? s * p.random(0.3, 0.7) : 0
				tests.push((x, y) => {
					const d = Math.hypot(x - cx, y - cy)
					return d < s && d > hole
				})
			} else if (kind === "rect" || kind === "band") {
				const a = tilt + (p.random(1) < 0.3 ? p.random(-0.5, 0.5) : 0)
				const ca = Math.cos(a)
				const sa = Math.sin(a)
				const hw = kind === "band" ? Math.hypot(W, H) : s * p.random(0.5, 1.6)
				const hh =
					kind === "band" ? s * p.random(0.08, 0.3) : s * p.random(0.3, 1)
				tests.push((x, y) => {
					const u = (x - cx) * ca + (y - cy) * sa
					const v = -(x - cx) * sa + (y - cy) * ca
					return Math.abs(u) < hw && Math.abs(v) < hh
				})
			} else {
				const sides = Math.floor(p.random(3, 7))
				const a0 = p.random(p.TWO_PI)
				const poly: Poly = []
				for (let k = 0; k < sides; k++) {
					const a = a0 + (k / sides) * p.TWO_PI
					poly.push({ x: cx + Math.cos(a) * s, y: cy + Math.sin(a) * s })
				}
				tests.push((x, y) => pointInConvex(poly, { x, y }))
			}
		}
		const xor = p.random(1) < 0.35
		const invert = p.random(1) < 0.25
		return (x, y) => {
			let inside = false
			for (const t of tests) {
				if (t(x, y)) {
					inside = xor ? !inside : true
					if (!xor) break
				}
			}
			return inside !== invert ? 1 : 0
		}
	}

	const makeField = (): ((x: number, y: number) => number) => {
		const pickField = (): ((x: number, y: number) => number) =>
			weighted<() => (x: number, y: number) => number>([
				[noiseField, 3],
				[gradientField, 2],
				[ringField, 1.5],
				[shapeField, 2.5],
			])()
		const first = pickField()
		const floor = p.random(0.004, 0.15)
		if (p.random(1) < 0.25) {
			const second = pickField()
			return (x, y) =>
				floor + (1 - floor) * first(x, y) * (0.25 + 0.75 * second(x, y))
		}
		return (x, y) => floor + (1 - floor) * first(x, y)
	}

	// ---- Relaxation on the grid ----

	// One round: every grid pixel finds its nearest site through a bucket grid, searched in
	// growing rings until no closer site can remain, and adds its density-weighted position
	// to that site; each site then moves to its weighted centroid
	const relax = (): void => {
		const n = sites.length
		const bs = Math.max(2, Math.sqrt((gw * gh) / n))
		const bw = Math.ceil(gw / bs)
		const bh = Math.ceil(gh / bs)
		const counts = new Int32Array(bw * bh + 1)
		const gx = new Float32Array(n)
		const gy = new Float32Array(n)
		const bucketOf = new Int32Array(n)
		for (let i = 0; i < n; i++) {
			gx[i] = sites[i].x * gs
			gy[i] = sites[i].y * gs
			const bx = Math.min(bw - 1, Math.max(0, Math.floor(gx[i] / bs)))
			const by = Math.min(bh - 1, Math.max(0, Math.floor(gy[i] / bs)))
			bucketOf[i] = by * bw + bx
			counts[bucketOf[i] + 1]++
		}
		for (let b = 0; b < bw * bh; b++) counts[b + 1] += counts[b]
		const cursor = counts.slice(0, bw * bh)
		const items = new Int32Array(n)
		for (let i = 0; i < n; i++) items[cursor[bucketOf[i]]++] = i
		const sw = new Float64Array(n)
		const sx = new Float64Array(n)
		const sy = new Float64Array(n)
		const maxRing = Math.max(bw, bh)
		for (let y = 0; y < gh; y++) {
			const py = y + 0.5
			const by = Math.min(bh - 1, Math.floor(py / bs))
			for (let x = 0; x < gw; x++) {
				const px = x + 0.5
				const bx = Math.min(bw - 1, Math.floor(px / bs))
				let best = -1
				let bestD = Number.POSITIVE_INFINITY
				for (let r = 0; r <= maxRing; r++) {
					const y0 = by - r
					const y1 = by + r
					for (let yy = Math.max(0, y0); yy <= Math.min(bh - 1, y1); yy++) {
						const edge = yy === y0 || yy === y1
						const step = edge ? 1 : 2 * r
						for (let xx = bx - r; xx <= bx + r; xx += step || 1) {
							if (xx < 0 || xx >= bw) continue
							const b = yy * bw + xx
							for (let k = counts[b]; k < counts[b + 1]; k++) {
								const s = items[k]
								const d = (gx[s] - px) ** 2 + (gy[s] - py) ** 2
								if (d < bestD) {
									bestD = d
									best = s
								}
							}
						}
					}
					if (best >= 0 && bestD <= (r * bs) ** 2) break
				}
				const w = grid[y * gw + x]
				sw[best] += w
				sx[best] += w * px
				sy[best] += w * py
			}
		}
		for (let i = 0; i < n; i++) {
			if (sw[i] > 0) sites[i] = { x: sx[i] / sw[i] / gs, y: sy[i] / sw[i] / gs }
		}
	}

	// ---- Drawing ----

	const tracePoly = (poly: Poly, radius: number): void => {
		const n = poly.length
		if (radius <= 0) {
			context.moveTo(poly[0].x, poly[0].y)
			for (let k = 1; k < n; k++) context.lineTo(poly[k].x, poly[k].y)
			context.closePath()
			return
		}
		// Rounded corners: from the middle of each edge, an arc at each corner, the radius
		// limited by the shorter neighbouring edge
		const mid = (a: Point, b: Point): Point => ({
			x: (a.x + b.x) / 2,
			y: (a.y + b.y) / 2,
		})
		const start = mid(poly[n - 1], poly[0])
		context.moveTo(start.x, start.y)
		for (let k = 0; k < n; k++) {
			const prev = poly[(k + n - 1) % n]
			const v = poly[k]
			const next = poly[(k + 1) % n]
			const lim =
				Math.min(
					Math.hypot(v.x - prev.x, v.y - prev.y),
					Math.hypot(next.x - v.x, next.y - v.y),
				) * 0.5
			const m = mid(v, next)
			context.arcTo(v.x, v.y, m.x, m.y, Math.min(radius, lim))
		}
		context.closePath()
	}

	// Splits a big tile into a small diagram of its own, relaxed to plain centroids
	const subdivide = (poly: Poly, count: number): Poly[] => {
		let minX = Number.POSITIVE_INFINITY
		let minY = Number.POSITIVE_INFINITY
		let maxX = Number.NEGATIVE_INFINITY
		let maxY = Number.NEGATIVE_INFINITY
		for (const q of poly) {
			minX = Math.min(minX, q.x)
			minY = Math.min(minY, q.y)
			maxX = Math.max(maxX, q.x)
			maxY = Math.max(maxY, q.y)
		}
		let pts: Point[] = []
		let tries = 0
		while (pts.length < count && tries < count * 50) {
			tries++
			const q = { x: p.random(minX, maxX), y: p.random(minY, maxY) }
			if (pointInConvex(poly, q)) pts.push(q)
		}
		if (pts.length < 2) return [poly]
		let cells = voronoi(pts, poly)
		const steps = Math.floor(p.random(2, 9))
		for (let s = 0; s < steps; s++) {
			pts = cells.map((c, i) => (c.length > 2 ? centroid(c) : pts[i]))
			cells = voronoi(pts, poly)
		}
		return cells.filter((c) => c.length > 2)
	}

	const render = (): void => {
		const pal = paletteToRgb(p, colors)
		if (pal.length === 0) pal.push([20, 20, 20], [240, 240, 240])
		if (pal.length === 1) pal.push(mix(pal[0], [255, 255, 255], 0.7))
		const sorted = [...pal].sort((a, b) => luminance(a) - luminance(b))
		const darkGround = p.random(1) < 0.6
		const ground = darkGround ? sorted[0] : sorted[sorted.length - 1]
		const fills = sorted.filter((c) => c !== ground)
		const shuffled = p.shuffle([...fills])

		const frame: Poly = [
			{ x: 0, y: 0 },
			{ x: W, y: 0 },
			{ x: W, y: H },
			{ x: 0, y: H },
		]
		const jittered = sites.map((s) => ({
			x: s.x + p.random(-1e-3, 1e-3),
			y: s.y + p.random(-1e-3, 1e-3),
		}))
		const polys = voronoi(jittered, frame)
		const cells: Cell[] = []
		polys.forEach((poly, i) => {
			if (poly.length < 3) return
			const c = centroid(poly)
			cells.push({
				site: jittered[i],
				poly,
				area: Math.abs(signedArea(poly)),
				c,
				d: densityAt(c.x, c.y),
			})
		})
		const avgArea = (W * H) / Math.max(1, cells.length)
		const avgSize = Math.sqrt(avgArea)
		const logAreas = cells.map((c) => Math.log(c.area + 1))
		const minLog = Math.min(...logAreas)
		const maxLog = Math.max(...logAreas)
		let minD = Number.POSITIVE_INFINITY
		let maxD = Number.NEGATIVE_INFINITY
		for (const c of cells) {
			minD = Math.min(minD, c.d)
			maxD = Math.max(maxD, c.d)
		}

		// Fill color per cell
		const scheme = weighted<string>([
			["density", 2],
			["area", 2],
			["gradient", 2],
			["noise", 1.5],
			["random", 1.5],
		])
		const ga = p.random(p.TWO_PI)
		const gCycles = p.random(0.6, 2.5)
		const gExp = p.random(1, 4)
		const nf = p.random(0.001, 0.004) / unit
		const no = p.random(1000)
		const rampCols = p.random(1) < 0.5 ? fills : shuffled
		const flipRamp = p.random(1) < 0.5
		const posterize = p.random(1) < 0.5
		const fillOf = (cell: Cell, i: number): Rgb => {
			let v = 0
			if (scheme === "density")
				v = (cell.d - minD) / Math.max(1e-6, maxD - minD)
			else if (scheme === "area")
				v = (logAreas[i] - minLog) / Math.max(1e-6, maxLog - minLog)
			else if (scheme === "gradient") {
				const t =
					((cell.c.x - W / 2) * Math.cos(ga) +
						(cell.c.y - H / 2) * Math.sin(ga)) /
						Math.hypot(W, H) +
					0.5 +
					simplexNoise(cell.c.x * nf + no, cell.c.y * nf) * 0.15
				return gradientColor(shuffled, t * gCycles * shuffled.length, gExp)
			} else if (scheme === "noise") {
				const t = simplexNoise(cell.c.x * nf + no, cell.c.y * nf) * 0.5 + 0.5
				return shuffled[Math.floor(t * shuffled.length * 1.5) % shuffled.length]
			} else return pick(shuffled)
			if (flipRamp) v = 1 - v
			if (posterize) {
				return rampCols[
					Math.min(rampCols.length - 1, Math.floor(v * rampCols.length))
				]
			}
			return ramp(rampCols, v)
		}

		context.fillStyle = css(ground)
		context.fillRect(0, 0, W, H)

		const style = weighted<string>([
			["tiles", 4],
			["stipple", 2],
			["outline", 1.5],
			["nested", 2],
			["facets", 1.8],
		])
		if (style === "stipple") {
			const fill = p.random(0.45, 0.95)
			const bySize = p.random(1) < 0.5
			const ink = p.random(1) < 0.4 ? pick(fills) : null
			cells.forEach((cell, i) => {
				const rCell = Math.sqrt(cell.area / Math.PI)
				const r = bySize
					? rCell * fill
					: avgSize *
						0.5 *
						fill *
						Math.sqrt((cell.d - minD) / Math.max(1e-6, maxD - minD))
				if (r < 0.3) return
				context.fillStyle = css(ink ?? fillOf(cell, i))
				context.beginPath()
				context.arc(
					cell.site.x,
					cell.site.y,
					Math.min(r, inRadius(cell) * 0.96),
					0,
					p.TWO_PI,
				)
				context.fill()
			})
		} else if (style === "facets") {
			// Each tile as a low pyramid: a triangle from its centroid to each edge, lit from
			// one side by how much the edge faces the light
			const light = p.random(p.TWO_PI)
			const lx = Math.cos(light)
			const ly = Math.sin(light)
			const strength = p.random(0.25, 0.6)
			const joint =
				p.random(1) < 0.4 ? 0 : Math.max(0.6, avgSize * p.random(0.02, 0.1))
			context.lineJoin = "round"
			context.lineWidth = 0.6
			cells.forEach((cell, i) => {
				const col = fillOf(cell, i)
				const tile = insetPoly(cell.poly, joint / 2)
				if (tile.length < 3) return
				const sign = signedArea(tile) > 0 ? 1 : -1
				const apex = centroid(tile)
				for (let k = 0; k < tile.length; k++) {
					const a = tile[k]
					const b = tile[(k + 1) % tile.length]
					const len = Math.hypot(b.x - a.x, b.y - a.y)
					if (len < 1e-6) continue
					const nx = ((b.y - a.y) / len) * sign
					const ny = (-(b.x - a.x) / len) * sign
					const lit = nx * lx + ny * ly
					const shade =
						lit > 0
							? mix(col, [255, 255, 255], lit * strength)
							: mix(col, [0, 0, 0], -lit * strength)
					context.fillStyle = css(shade)
					context.strokeStyle = css(shade)
					context.beginPath()
					context.moveTo(apex.x, apex.y)
					context.lineTo(a.x, a.y)
					context.lineTo(b.x, b.y)
					context.closePath()
					context.fill()
					context.stroke()
				}
			})
		} else if (style === "outline") {
			const line = Math.max(1, Math.min(4, avgSize * p.random(0.03, 0.08)))
			const solid = p.random(1) < 0.5 ? p.random(0.05, 0.3) : 0
			// The ink stands out most against the ground
			const ink = [...fills].sort(
				(a, b) =>
					Math.abs(luminance(b) - luminance(ground)) -
					Math.abs(luminance(a) - luminance(ground)),
			)[0]
			const colorLines = p.random(1) < 0.4
			const dot = p.random(0.04, 0.16)
			const dotBySize = p.random(1) < 0.5
			context.lineJoin = "round"
			cells.forEach((cell, i) => {
				const col = fillOf(cell, i)
				const filled = solid > 0 && p.random(1) < solid
				if (filled) {
					const inner = insetPoly(cell.poly, line * 1.5)
					if (inner.length > 2) {
						context.fillStyle = css(col)
						context.beginPath()
						tracePoly(inner, 0)
						context.fill()
					}
				}
				const contrast = Math.abs(luminance(col) - luminance(ground)) > 70
				context.strokeStyle = css(colorLines && contrast ? col : ink, 0.9)
				context.lineWidth = line
				context.beginPath()
				tracePoly(cell.poly, 0)
				context.stroke()
				context.fillStyle = css(contrast && !filled ? col : ink)
				const r = dotBySize ? Math.sqrt(cell.area) * dot : avgSize * dot
				context.beginPath()
				context.arc(cell.site.x, cell.site.y, Math.max(0.8, r), 0, p.TWO_PI)
				context.fill()
			})
		} else {
			const joint = Math.max(0.6, avgSize * p.random(0.03, 0.14))
			const radius = p.random(1) < 0.45 ? avgSize * p.random(0.08, 0.4) : 0
			const insets = p.random(1) < 0.3
			const shadow = !insets && p.random(1) < 0.3
			const nested = style === "nested"
			const bigShare = p.random(0.1, 0.4)
			const areaCut = [...cells.map((c) => c.area)].sort((a, b) => b - a)[
				Math.floor(cells.length * bigShare)
			]
			const subTarget = avgArea * p.random(0.06, 0.25)
			const drawTile = (poly: Poly, col: Rgb, j: number, r: number): void => {
				const tile = insetPoly(poly, j / 2)
				if (tile.length < 3) return
				if (shadow) {
					context.fillStyle = css(mix(ground, [0, 0, 0], 0.4), 0.5)
					context.beginPath()
					context.save()
					context.translate(j * 0.5, j * 0.6)
					tracePoly(tile, r)
					context.restore()
					context.fill()
				}
				context.fillStyle = css(col)
				context.beginPath()
				tracePoly(tile, r)
				context.fill()
				if (insets) {
					const inner = insetPoly(
						tile,
						Math.max(j, Math.sqrt(Math.abs(signedArea(tile))) * 0.18),
					)
					if (inner.length > 2) {
						context.fillStyle = css(
							mix(
								col,
								luminance(col) > 128 ? [0, 0, 0] : [255, 255, 255],
								0.18,
							),
						)
						context.beginPath()
						tracePoly(inner, r * 0.6)
						context.fill()
					}
				}
			}
			cells.forEach((cell, i) => {
				const col = fillOf(cell, i)
				if (nested && cell.area >= areaCut && cell.area > subTarget * 3) {
					const count = Math.min(
						40,
						Math.max(3, Math.round(cell.area / subTarget)),
					)
					const subs = subdivide(insetPoly(cell.poly, joint / 2), count)
					for (const sub of subs) {
						const c = centroid(sub)
						const n = simplexNoise(c.x * nf * 4 + no, c.y * nf * 4) * 0.5 + 0.5
						const subCol =
							p.random(1) < 0.3 ? pick(fills) : mix(col, ramp(fills, n), 0.35)
						drawTile(sub, subCol, joint * 0.45, radius * 0.4)
					}
				} else {
					drawTile(cell.poly, col, joint, radius)
				}
			})
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		W = p.width
		H = p.height
		unit = H / 960
		densityAt = makeField()

		const count = Math.floor(Math.exp(p.random(Math.log(200), Math.log(4000))))
		rounds = p.random(1) < 0.12 ? 0 : Math.floor(p.random(1) ** 1.2 * 30) + 1
		round = 0

		// Density on a grid of about 45 pixels per site
		const pixels = Math.max(60000, Math.min(220000, count * 45))
		gs = Math.sqrt(pixels / (W * H))
		gw = Math.max(8, Math.round(W * gs))
		gh = Math.max(8, Math.round(H * gs))
		gs = gw / W
		grid = new Float32Array(gw * gh)
		for (let y = 0; y < gh; y++) {
			for (let x = 0; x < gw; x++) {
				grid[y * gw + x] = densityAt((x + 0.5) / gs, (y + 0.5) / gs)
			}
		}

		// Sites drawn from the density, or uniform
		sites = []
		const fromDensity = p.random(1) < 0.7
		let tries = 0
		while (sites.length < count && tries < count * 400) {
			tries++
			const x = p.random(W)
			const y = p.random(H)
			if (!fromDensity || p.random(1) < densityAt(x, y)) sites.push({ x, y })
		}
		while (sites.length < count) sites.push({ x: p.random(W), y: p.random(H) })

		stage = 0
		context.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (sites.length === 0) return
		if (stage === 0) {
			const start = performance.now()
			while (round < rounds && performance.now() - start < 60) {
				relax()
				round++
			}
			if (round >= rounds) stage = 1
			return
		}
		render()
		p.noLoop()
		context.canvas.dataset.done = "true"
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_lloyd",
	})
}

new p5(sketch)
