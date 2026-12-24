import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

type Point = { x: number; y: number; z: number }

type Triangle = [Point, Point, Point]

// Bowyer-Watson Delaunay triangulation (the original used the Triangulate library)
const triangulate = (input: Point[]): Triangle[] => {
	const vertices: Point[] = []
	for (const v of input) {
		if (!vertices.some((o) => o.x === v.x && o.y === v.y)) vertices.push(v)
	}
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
	const superTriangle: Triangle = [
		{ x: mx - d, y: my - d, z: 0 },
		{ x: mx + d, y: my - d, z: 0 },
		{ x: mx, y: my + d, z: 0 },
	]

	type Entry = { t: Triangle; cx: number; cy: number; r2: number }
	const entry = (t: Triangle): Entry => {
		const [a, b, c] = t
		const dd = 2 * (a.x * (b.y - c.y) + b.x * (c.y - a.y) + c.x * (a.y - b.y))
		if (Math.abs(dd) < 1e-12) {
			return { t, cx: a.x, cy: a.y, r2: Number.POSITIVE_INFINITY }
		}
		const a2 = a.x * a.x + a.y * a.y
		const b2 = b.x * b.x + b.y * b.y
		const c2 = c.x * c.x + c.y * c.y
		const cx = (a2 * (b.y - c.y) + b2 * (c.y - a.y) + c2 * (a.y - b.y)) / dd
		const cy = (a2 * (c.x - b.x) + b2 * (a.x - c.x) + c2 * (b.x - a.x)) / dd
		return { t, cx, cy, r2: (a.x - cx) ** 2 + (a.y - cy) ** 2 }
	}

	let triangles: Entry[] = [entry(superTriangle)]
	for (const v of vertices) {
		const kept: Entry[] = []
		const edges: [Point, Point][] = []
		for (const tri of triangles) {
			if ((v.x - tri.cx) ** 2 + (v.y - tri.cy) ** 2 < tri.r2) {
				for (let k = 0; k < 3; k++) {
					const e1 = tri.t[k]
					const e2 = tri.t[(k + 1) % 3]
					const shared = edges.findIndex(
						([o1, o2]) => (o1 === e1 && o2 === e2) || (o1 === e2 && o2 === e1),
					)
					if (shared >= 0) edges.splice(shared, 1)
					else edges.push([e1, e2])
				}
			} else {
				kept.push(tri)
			}
		}
		for (const [e1, e2] of edges) kept.push(entry([e1, e2, v]))
		triangles = kept
	}
	return triangles
		.map((tri) => tri.t)
		.filter((t) => !t.some((v) => superTriangle.includes(v)))
}

// Processing curvePoint with the default tightness (Catmull-Rom)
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

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let fillLayer: p5.Graphics
	// Processing sketch was 960 px wide
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		fillLayer = p.createGraphics(p.width, p.height)
		fillLayer.pixelDensity(2)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / 960
		const [br, bg, bb] = rcol()
		p.background(br, bg, bb)

		ctx.lineWidth = 0.5 * unit
		for (let i = 0; i < 5; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(p.width)
			arc2(x, y, s * 0.1, s, rcol(), 0, p.random(100, 200))
		}

		// Area-scaled count of specks
		const specks = p.round((2000 * p.width * p.height) / (960 * 960))
		for (let i = 0; i < specks; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(3) * unit
			ctx.fillStyle = rgba(rcol(), 255)
			ctx.beginPath()
			ctx.ellipse(x, y, s / 2, s / 2, 0, 0, p.TWO_PI)
			ctx.fill()
		}

		for (let i = 0; i < 26; i++) {
			const sub = 2 ** (1 + p.floor(p.random(6)))
			const ss = p.width / sub
			const rows = p.ceil(p.height / ss)
			ctx.strokeStyle = rgba(rcol(), p.random(200, 255))
			ctx.lineWidth = ss * p.random(0.05)
			ctx.lineCap = "round"
			ctx.beginPath()
			for (let j = 0; j <= sub; j++) {
				ctx.moveTo(j * ss, 0)
				ctx.lineTo(j * ss, p.height)
			}
			for (let j = 0; j <= rows; j++) {
				ctx.moveTo(0, j * ss)
				ctx.lineTo(p.width, j * ss)
			}
			ctx.stroke()
			for (let j = 0; j < sub * 0.04; j++) {
				const x = ss * p.floor(p.random(sub))
				const y = ss * p.floor(p.random(rows))
				ctx.fillStyle = rgba(rcol(), p.random(200))
				ctx.fillRect(x, y, ss, ss)
			}
		}

		const sub = 16
		const ss = p.width / sub
		const rows = p.height / ss
		let ax = 0
		let ay = 0
		const points: Point[] = []
		for (let i = 0; i < 30; i++) {
			const x = Math.trunc(p.random(-4, sub + 4)) * ss
			const y = Math.trunc(p.random(-4, rows + 4)) * ss
			const s = ss * p.random(0.2, 1) * p.random(1)
			points.push({ x, y, z: s })
		}

		// The Triangulate library sorts the points by x in place
		points.sort((a, b) => a.x - b.x)
		const triangles = triangulate(points)
		drawMesh(triangles)

		for (let i = 0; i < points.length; i++) {
			const pt = points[i]
			let s = pt.z
			if (i > 0) wire(ax, ay, pt.x, pt.y)
			ax = pt.x
			ay = pt.y

			ctx.fillStyle = rgba(rcol(), 255)
			ctx.beginPath()
			ctx.ellipse(pt.x, pt.y, s / 2, s / 2, 0, 0, p.TWO_PI)
			ctx.fill()
			s *= p.random(0.2, 0.6)
			ctx.fillStyle = rgba(rcol(), 255)
			ctx.beginPath()
			ctx.ellipse(pt.x, pt.y, s / 2, s / 2, 0, 0, p.TWO_PI)
			ctx.fill()
		}

		for (let k = 0; k < 2; k++) {
			const cc = p.floor(p.random(200))
			const cs = p.width / cc
			ctx.fillStyle = rgba(rcol(), p.random(200))
			if (cc === 0) continue
			const cellRows = p.ceil(p.height / cs)
			ctx.beginPath()
			for (let j = 0; j <= cellRows; j++) {
				for (let i = 0; i < cc; i++) {
					ctx.rect((i - 0.05) * cs, (j - 0.05) * cs, cs * 0.1, cs * 0.1)
				}
			}
			ctx.fill()
		}
	}

	// TRIANGLES shape with a fill and a stroke color per vertex: fills are blended
	// across each triangle, then edges are stroked with a gradient between their ends
	const drawMesh = (triangles: Triangle[]): void => {
		const fills: [Rgb, number][][] = []
		const strokes: Rgb[][] = []
		for (let i = 0; i < triangles.length; i++) {
			const s1 = rcol()
			const f1: [Rgb, number] = [rcol(), p.random(200) * p.random(1)]
			const f2: [Rgb, number] = [rcol(), p.random(200) * p.random(1)]
			const s2 = rcol()
			const s3 = rcol()
			const f3: [Rgb, number] = [rcol(), p.random(200) * p.random(1)]
			fills.push([f1, f2, f3])
			strokes.push([s1, s2, s3])
		}

		const layer = fillLayer.drawingContext as CanvasRenderingContext2D
		fillLayer.clear()
		layer.globalCompositeOperation = "lighter"
		for (let i = 0; i < triangles.length; i++) {
			const t = triangles[i]
			for (let k = 0; k < 3; k++) {
				const [rgb, alpha] = fills[i][k]
				const values: [number, number, number] = [0, 0, 0]
				values[k] = 1
				const gradient = triangleGradient(layer, t, values)
				if (!gradient) continue
				gradient.addColorStop(0, rgba(rgb, 0))
				gradient.addColorStop(1, rgba(rgb, alpha))
				layer.fillStyle = gradient
				layer.beginPath()
				layer.moveTo(t[0].x, t[0].y)
				layer.lineTo(t[1].x, t[1].y)
				layer.lineTo(t[2].x, t[2].y)
				layer.closePath()
				layer.fill()
			}
		}
		layer.globalCompositeOperation = "source-over"
		p.image(fillLayer, 0, 0)

		ctx.lineWidth = 2 * unit
		ctx.lineCap = "round"
		for (let i = 0; i < triangles.length; i++) {
			const t = triangles[i]
			for (let k = 0; k < 3; k++) {
				const a = t[k]
				const b = t[(k + 1) % 3]
				const gradient = ctx.createLinearGradient(a.x, a.y, b.x, b.y)
				gradient.addColorStop(0, rgba(strokes[i][k], 255))
				gradient.addColorStop(1, rgba(strokes[i][(k + 1) % 3], 255))
				ctx.strokeStyle = gradient
				ctx.beginPath()
				ctx.moveTo(a.x, a.y)
				ctx.lineTo(b.x, b.y)
				ctx.stroke()
			}
		}
	}

	// Linear gradient matching values interpolated across a triangle, from its minimum to its maximum
	const triangleGradient = (
		target: CanvasRenderingContext2D,
		t: Triangle,
		values: [number, number, number],
	): CanvasGradient | null => {
		const [a, b, c] = t
		const denom = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)
		if (Math.abs(denom) < 1e-9) return null
		const df1 = values[1] - values[0]
		const df2 = values[2] - values[0]
		const gx = (df1 * (c.y - a.y) - df2 * (b.y - a.y)) / denom
		const gy = (df2 * (b.x - a.x) - df1 * (c.x - a.x)) / denom
		const g2 = gx * gx + gy * gy
		if (g2 < 1e-18) return null
		const fmin = Math.min(...values)
		const fmax = Math.max(...values)
		const k0 = (fmin - values[0]) / g2
		const k1 = (fmax - values[0]) / g2
		return target.createLinearGradient(
			a.x + gx * k0,
			a.y + gy * k0,
			a.x + gx * k1,
			a.y + gy * k1,
		)
	}

	const wire = (x1: number, y1: number, x2: number, y2: number): void => {
		const dy = Math.abs(y1 - y2) + Math.abs(x1 - x2)
		const cx = (x1 + x2) * 0.5
		const cy = (y1 + y2) * 0.5 + dy * p.random(0.4, 1.2)

		// Number of dots in the original 960 px sketch
		const steps = p.floor((p.dist(x1, y1, cx, cy) / unit) * 6)
		const maxSize = p.random(10, 30) * 0.15 * unit
		const minSize = maxSize * p.random(0.6, 1)

		const os = p.random(0.012)
		let ic = p.random(rgbColors.length)
		// Coincident ends give t = NaN in the original, which draws nothing
		if (steps === 0) return
		const dot = (x: number, y: number, s: number, value: number): void => {
			ctx.fillStyle = rgba(getColor(value), 255)
			ctx.beginPath()
			ctx.ellipse(x, y, Math.abs(s) / 2, Math.abs(s) / 2, 0, 0, p.TWO_PI)
			ctx.fill()
		}
		for (let i = 0; i <= steps; i++) {
			const t = i / steps
			const x = curvePoint(x1, x1, cx, x2, t)
			const y = curvePoint(y1, y1, cy, y2, t)
			let s = p.map(t, 0, 1, 0.2, 0.5)
			s = p.map(Math.cos(i * os), 0, 1, minSize * s, maxSize * s)
			dot(x, y, s, ic + t * rgbColors.length)
		}
		ic += steps * rgbColors.length
		for (let i = 0; i <= steps; i++) {
			const t = i / steps
			const x = curvePoint(x1, cx, x2, x2, t)
			const y = curvePoint(y1, cy, y2, y2, t)
			let s = p.map(t, 0, 1, 0.5, 1)
			s = p.map(Math.cos(i * os), 0, 1, minSize * s, maxSize * s)
			dot(x, y, s, ic + t * rgbColors.length)
		}
	}

	// Ring of quads fading from alpha1 inside to alpha2 outside, each quad stroked faintly in white
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		rgb: Rgb,
		alpha1: number,
		alpha2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(rgb, alpha1))
		gradient.addColorStop(1, rgba(rgb, alpha2))
		ctx.fillStyle = gradient
		ctx.strokeStyle = `rgba(255,255,255,${4 / 255})`
		const cc = Math.max(8, Math.floor((Math.max(r1, r2) * Math.PI) / unit))
		const da = p.TWO_PI / cc
		for (let i = 0; i < cc; i++) {
			const ang = da * i
			const c1 = Math.cos(ang)
			const n1 = Math.sin(ang)
			const c2 = Math.cos(ang + da)
			const n2 = Math.sin(ang + da)
			ctx.beginPath()
			ctx.moveTo(x + c1 * r1, y + n1 * r1)
			ctx.lineTo(x + c2 * r1, y + n2 * r1)
			ctx.lineTo(x + c2 * r2, y + n2 * r2)
			ctx.lineTo(x + c1 * r2, y + n1 * r2)
			ctx.closePath()
			ctx.fill()
			ctx.stroke()
		}
	}

	const rgba = (rgb: Rgb, alpha: number): string => {
		return `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		// Java's int(NaN) is 0
		const v = Number.isFinite(value) ? Math.abs(value) % n : 0
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "dados",
	})
}

new p5(sketch)
