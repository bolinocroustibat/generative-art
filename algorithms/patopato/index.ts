import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 px square
const BASE = 960

type Vec = { x: number; y: number }

type Rgb = [number, number, number]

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

// Catmull-Rom point, same as Processing's curvePoint with curveTightness(0)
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
	let buffer: HTMLCanvasElement

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		// CPU-backed buffer: hundreds of thousands of tiny shapes rasterize faster there
		buffer = document.createElement("canvas")
		const context = buffer.getContext("2d", { willReadFrequently: true })
		if (!context) throw new Error("No 2D context")
		ctx = context
		seed = p.floor(p.random(999999))
		generate()
	}

	const rgba = (c: Rgb, alpha: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${p.constrain(alpha, 0, 255) / 255})`

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	// Same as getInterpolatedColor
	const getColor = (v: number): Rgb => {
		const n = rgbColors.length
		const w = Math.abs(v) % n
		const c1 = rgbColors[Math.floor(w) % n]
		const c2 = rgbColors[Math.floor(w + 1) % n]
		const t = w % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const ellipse = (x: number, y: number, s: number): void => {
		ctx.beginPath()
		ctx.ellipse(x, y, Math.abs(s) / 2, Math.abs(s) / 2, 0, 0, Math.PI * 2)
	}

	// Ring segment whose alpha goes from shd1 at the inner radius to shd2 at the outer,
	// cut in small quads; with a stroke, every quad gets an outline like in Processing
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: Rgb,
		shd1: number,
		shd2: number,
		stroke: string | null,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const amp = a2 - a1
		const ma = p.map(amp, 0, p.TAU, 0, 1)
		const cc = p.max(8, p.floor(p.max(r1, r2) * p.PI * ma))
		const da = amp / cc
		ctx.beginPath()
		for (let i = 0; i < cc; i++) {
			const ang = a1 + da * i
			ctx.moveTo(x + Math.cos(ang) * r1, y + Math.sin(ang) * r1)
			ctx.lineTo(x + Math.cos(ang + da) * r1, y + Math.sin(ang + da) * r1)
			ctx.lineTo(x + Math.cos(ang + da) * r2, y + Math.sin(ang + da) * r2)
			ctx.lineTo(x + Math.cos(ang) * r2, y + Math.sin(ang) * r2)
			ctx.closePath()
		}
		if (Math.abs(r1 - r2) > 1e-6) {
			const gradient = ctx.createRadialGradient(
				x,
				y,
				Math.abs(r1),
				x,
				y,
				Math.abs(r2),
			)
			gradient.addColorStop(0, rgba(col, shd1))
			gradient.addColorStop(1, rgba(col, shd2))
			ctx.fillStyle = gradient
			ctx.fill()
		}
		if (stroke) {
			ctx.lineWidth = 1
			ctx.strokeStyle = stroke
			ctx.stroke()
		}
	}

	// Hanging cable between two centers, drawn as a trail of tiny dots
	const wire = (x1: number, y1: number, x2: number, y2: number): void => {
		const dy = Math.abs(y1 - y2) + Math.abs(x1 - x2) * 0.2
		const cx = (x1 + x2) * 0.5
		const cy = (y1 + y2) * 0.5 + dy * 0.5
		const steps = p.floor(p.dist(x1, y1, cx, cy) * 3)
		const halves: [number, number, number, number, number, number][] = [
			[x1, x1, cx, x2, 0.2, 0.5],
			[x1, cx, x2, x2, 0.5, 1],
		]
		const halvesY: [number, number, number, number][] = [
			[y1, y1, cy, y2],
			[y1, cy, y2, y2],
		]
		for (let h = 0; h < 2; h++) {
			const [ax, bx, cxx, dx, s1, s2] = halves[h]
			const [ay, by, cyy, dyy] = halvesY[h]
			for (let i = 0; i <= steps; i++) {
				const t = i / steps
				const x = curvePoint(ax, bx, cxx, dx, t)
				const y = curvePoint(ay, by, cyy, dyy, t)
				let s = p.map(t, 0, 1, s1, s2)
				s = p.map(Math.cos(i * 0.2), 0, 1, 0.5 * s, 1.8 * s)
				ctx.fillStyle = rgba(getColor(t * rgbColors.length), 255)
				ellipse(x, y, s)
				ctx.fill()
				if (p.random(100) < 0.1) {
					ctx.strokeStyle = rgba(rcol(), 255)
					ctx.lineWidth = 1
					ellipse(x, y, s * 20)
					ctx.stroke()
				}
			}
		}
	}

	const generate = (): void => {
		// The original picks the background before seeding, so it changes on every render
		const back = rcol()

		p.randomSeed(seed)
		p.noiseSeed(seed)

		const density = p.pixelDensity()
		buffer.width = p.width * density
		buffer.height = p.height * density
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = rgba(back, 255)
		ctx.fillRect(0, 0, buffer.width, buffer.height)
		const unit = p.min(p.width, p.height) / BASE
		ctx.scale(unit * density, unit * density)
		const W = p.width / unit
		const H = p.height / unit

		let ax = 0
		let ay = 0
		const points: Vec[] = []
		const white: Rgb = [255, 255, 255]
		for (let i = 0; i < 100; i++) {
			let x = p.random(W)
			let y = p.random(H)
			points.push({ x, y })
			x -= x % 5
			y -= y % 5

			const s = p.random(BASE) * p.random(1)

			// Fan of translucent sectors around the center
			const ia = p.TAU
			let aa = ia
			let add = true
			while (add) {
				let na = aa + (p.PI * p.floor(p.random(8))) / 16
				if (na > ia + p.TAU) {
					add = false
					na = ia + p.TAU
				}
				const alp = p.random(255)
				arc2(x, y, s * 0.1, s, aa, na, rcol(), alp * 0.9, alp, rgba(white, 18))
				aa = na
			}

			const str = s * p.random(0.1)
			ctx.lineWidth = str
			ctx.strokeStyle = rgba(rcol(), 255)
			ellipse(x, y, s)
			if (str > 0) ctx.stroke()
			ctx.fillStyle = rgba(rcol(), 255)
			ellipse(x, y, s * 0.1)
			ctx.fill()

			// Rim cut in segments with a white glow on the outside
			const cc = p.floor(p.random(100) * p.random(1))
			const da = p.TAU / cc
			for (let j = 0; j < cc; j++) {
				arc2(
					x,
					y,
					s - str,
					s + str,
					da * j,
					da * (j + 1),
					rcol(),
					120,
					200,
					null,
				)
				arc2(
					x,
					y,
					s + str * 0.4,
					s + str,
					da * j,
					da * (j + 1),
					white,
					0,
					p.random(200 * p.random(1)),
					null,
				)
			}

			// Unused draw kept so the random sequence matches the original
			rcol()
			wire(x, y, ax, ay)
			ax = x
			ay = y
		}

		// Delaunay mesh over the centers; Processing blends a random alpha per vertex,
		// here each triangle takes the mean of its three
		ctx.lineWidth = 1
		ctx.strokeStyle = "rgba(0,0,0,0.0157)"
		for (const [i1, i2, i3] of triangulate(points)) {
			const alpha = (p.random(30) + p.random(30) + p.random(30)) / 3
			ctx.beginPath()
			ctx.moveTo(points[i1].x, points[i1].y)
			ctx.lineTo(points[i2].x, points[i2].y)
			ctx.lineTo(points[i3].x, points[i3].y)
			ctx.closePath()
			ctx.fillStyle = rgba(white, alpha)
			ctx.fill()
			ctx.stroke()
		}

		const main = p.drawingContext as CanvasRenderingContext2D
		main.save()
		main.setTransform(1, 0, 0, 1, 0, 0)
		main.drawImage(buffer, 0, 0)
		main.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "patopato",
	})
}

new p5(sketch)
