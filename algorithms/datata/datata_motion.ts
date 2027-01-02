import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of datata: the same triangulated disc on its plain disc. The triangles, kept as
// they were built, swing together about the disc's center, a third of a radian out and back over
// the loop, while the disc and its shadow stay still. At time 0 it is the still's picture; it
// loops.

// Scale of the triangle layer, kept sharper than the canvas so it stays crisp as it turns
const LAYER_SCALE = 2
// Largest angle of the swing, reached at 4 s
const SWING = 0.35

type Rgb = [number, number, number]

type Point = { x: number; y: number; z: number }

type Triangle = [Point, Point, Point]

// Bowyer-Watson Delaunay triangulation after the sketch's Triangulator tab:
// points are sorted by x and each new triangle is (edge start, edge end, new point)
const triangulate = (input: Point[]): Triangle[] => {
	const vertices = [...input].sort((a, b) => a.x - b.x)
	if (vertices.length < 3) return []
	let xmin = vertices[0].x
	let ymin = vertices[0].y
	let xmax = xmin
	let ymax = ymin
	for (const v of vertices) {
		xmin = Math.min(xmin, v.x)
		xmax = Math.max(xmax, v.x)
		ymin = Math.min(ymin, v.y)
		ymax = Math.max(ymax, v.y)
	}
	const dmax = Math.max(xmax - xmin, ymax - ymin) * 10
	const xmid = (xmax + xmin) * 0.5
	const ymid = (ymax + ymin) * 0.5
	const superTriangle: Triangle = [
		{ x: xmid - 2 * dmax, y: ymid - dmax, z: 0 },
		{ x: xmid, y: ymid + 2 * dmax, z: 0 },
		{ x: xmid + 2 * dmax, y: ymid - dmax, z: 0 },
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
		for (let j = triangles.length - 1; j >= 0; j--) {
			const tri = triangles[j]
			if ((v.x - tri.cx) ** 2 + (v.y - tri.cy) ** 2 <= tri.r2) {
				edges.push(
					[tri.t[0], tri.t[1]],
					[tri.t[1], tri.t[2]],
					[tri.t[2], tri.t[0]],
				)
			} else {
				kept.unshift(tri)
			}
		}
		// Edges shared by two removed triangles are interior and dropped
		const unique = edges.filter(
			([a, b], i) =>
				!edges.some(
					([c, d], k) =>
						k !== i && ((a === d && b === c) || (a === c && b === d)),
				),
		)
		for (const [e1, e2] of unique) kept.push(entry([e1, e2, v]))
		triangles = kept
	}
	return triangles
		.map((tri) => tri.t)
		.filter((t) => !t.some((v) => superTriangle.includes(v)))
}

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let under: HTMLCanvasElement | null = null
	let layer: HTMLCanvasElement | null = null
	let center = { x: 0, y: 0 }
	let half = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const canvas2d = (
		w: number,
		h: number,
	): [HTMLCanvasElement, CanvasRenderingContext2D] => {
		const c = document.createElement("canvas")
		c.width = w
		c.height = h
		const ctx = c.getContext("2d")
		if (!ctx) throw new Error("Canvas 2D is not available")
		return [c, ctx]
	}

	// The still's random calls, in the same order: the background, shadow and disc go to one
	// canvas, the triangles to another that turns
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Drawn in a space 960 px wide
		const span = p.min(p.width, p.height)
		const unit = span / 960
		const [underCanvas, ctx] = canvas2d(p.width, p.height)
		under = underCanvas
		ctx.fillStyle = rgba(rcol(), 255)
		ctx.fillRect(0, 0, p.width, p.height)

		const ss = span * p.random(0.56, 0.65)
		const cx = p.width * 0.5
		const cy = p.height * 0.5
		center = { x: cx, y: cy }

		// Soft shadow ring around the disc
		const shadow = ctx.createRadialGradient(cx, cy, ss * 0.5, cx, cy, ss * 0.6)
		shadow.addColorStop(0, `rgba(0,0,0,${30 / 255})`)
		shadow.addColorStop(1, "rgba(0,0,0,0)")
		ctx.fillStyle = shadow
		ctx.beginPath()
		ctx.arc(cx, cy, ss * 0.6, 0, p.TWO_PI)
		ctx.arc(cx, cy, ss * 0.5, p.TWO_PI, 0, true)
		ctx.fill()

		ctx.fillStyle = rgba(rcol(), 255)
		ctx.beginPath()
		ctx.arc(cx, cy, ss * 0.5, 0, p.TWO_PI)
		ctx.fill()

		const points: Point[] = []
		const r = ss * 0.5
		// Point count of the 960 px space
		const rOriginal = r / unit
		const cc = p.floor(
			Math.PI * rOriginal * rOriginal * 2 * p.random(0.00001, 0.001),
		)
		for (let i = 0; i < cc; i++) {
			const s = p.random(2, 10) * unit
			let rr = r - s * 0.5
			rr = Math.sqrt(p.random(rr * rr))
			const a = p.random(p.TWO_PI)
			points.push({ x: cx + Math.cos(a) * rr, y: cy + Math.sin(a) * rr, z: s })
		}

		// The triangles, on a square layer around the disc, centered on its middle
		half = Math.ceil(r) + 2
		const side = half * 2 * LAYER_SCALE
		const [layerCanvas, lctx] = canvas2d(side, side)
		layer = layerCanvas
		lctx.setTransform(
			LAYER_SCALE,
			0,
			0,
			LAYER_SCALE,
			(half - cx) * LAYER_SCALE,
			(half - cy) * LAYER_SCALE,
		)
		const tris = triangulate(points)
		for (const t of tris) {
			if (p.dist(cx, cy, t[0].x, t[0].y) > ss * 0.5) continue
			lctx.fillStyle = rgba(rcol(), 255)
			trianglePath(lctx, t)
			lctx.fill()

			// Black shading with alpha 0, 10 and 50 at the three corners
			const gradient = triangleGradient(lctx, t, [0, 10, 50])
			if (!gradient) continue
			lctx.fillStyle = gradient
			trianglePath(lctx, t)
			lctx.fill()
		}
	}

	const trianglePath = (ctx: CanvasRenderingContext2D, t: Triangle): void => {
		ctx.beginPath()
		ctx.moveTo(t[0].x, t[0].y)
		ctx.lineTo(t[1].x, t[1].y)
		ctx.lineTo(t[2].x, t[2].y)
		ctx.closePath()
	}

	// Linear black gradient whose alpha matches the corner values interpolated across the triangle
	const triangleGradient = (
		ctx: CanvasRenderingContext2D,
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
		const gradient = ctx.createLinearGradient(
			a.x + gx * k0,
			a.y + gy * k0,
			a.x + gx * k1,
			a.y + gy * k1,
		)
		gradient.addColorStop(0, `rgba(0,0,0,${fmin / 255})`)
		gradient.addColorStop(1, `rgba(0,0,0,${fmax / 255})`)
		return gradient
	}

	const rgba = (rgb: Rgb, alpha: number): string => {
		return `rgba(${rgb[0] | 0},${rgb[1] | 0},${rgb[2] | 0},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.draw = (): void => {
		if (!under || !layer) return
		const angle = SWING * (1 - Math.cos(loopPhase(p))) * 0.5
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(under, 0, 0)
		ctx.translate(center.x, center.y)
		ctx.rotate(angle)
		ctx.imageSmoothingQuality = "high"
		ctx.drawImage(layer, -half, -half, half * 2, half * 2)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "datata_motion",
	})
}

new p5(sketch)
