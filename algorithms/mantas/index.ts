import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Vec = { x: number; y: number }
type Triangle = [number, number, number]
type Cell = { t: Triangle; x: number; y: number; r2: number }

// Bowyer-Watson Delaunay triangulation (the original used the Triangulate library), returns vertex indices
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

	const cell = (t: Triangle): Cell => {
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

	let cells: Cell[] = [cell([n, n + 1, n + 2])]
	for (let i = 0; i < n; i++) {
		const v = pts[i]
		const kept: Cell[] = []
		const edges = new Map<string, [number, number]>()
		for (const c of cells) {
			if ((v.x - c.x) ** 2 + (v.y - c.y) ** 2 < c.r2) {
				for (let k = 0; k < 3; k++) {
					const e1 = c.t[k]
					const e2 = c.t[(k + 1) % 3]
					const key = e1 < e2 ? `${e1},${e2}` : `${e2},${e1}`
					if (edges.has(key)) edges.delete(key)
					else edges.set(key, [e1, e2])
				}
			} else {
				kept.push(c)
			}
		}
		for (const [e1, e2] of edges.values()) kept.push(cell([e1, e2, i]))
		cells = kept
	}
	return cells.map((c) => c.t).filter((t) => t[0] < n && t[1] < n && t[2] < n)
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// A CPU-backed context: many small gradient fills raster faster in software
		const element = document.createElement("canvas")
		element.getContext("2d", { willReadFrequently: true })
		p.createCanvas(dimensions.width, dimensions.height, p.P2D, element)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		// The original picks the background before seeding, so it changes on every render
		const back = rcol()

		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rgb(back))

		desAng = p.random(1000)
		detAng = p.random(0.01)
		desDes = p.random(1000)
		detDes = p.random(0.01)

		p.noiseDetail(2)

		// Warped discs, each in three layers
		const points: Vec[] = []
		for (let i = 0; i < 200; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.width * p.random(1) * p.random(1) * p.random(1)
			points.push({ x, y })
			rcol() // the original sets fills that the disc overrides
			p.random(120, 255)
			disc(x, y, s)
			rcol()
			p.random(120, 255)
			disc(x, y, s * 0.9)
			rcol()
			disc(x, y, s * 0.4)
		}

		// Warped Delaunay mesh over the disc centers
		// The Triangulate library sorts the points by x first
		const order = [...points].sort((a, b) => a.x - b.x)
		ctx.lineWidth = 1
		for (const t of triangulate(order)) {
			const p1 = order[t[0]]
			const p2 = order[t[1]]
			const p3 = order[t[2]]
			curve(p1, p2)
			curve(p2, p3)
			curve(p3, p1)
		}
	}

	// Edge pushed by the warp field, fading from one palette color to another
	const curve = (a: Vec, b: Vec): void => {
		const cc = p.floor(p.max(2, p.dist(a.x, a.y, b.x, b.y) * 0.8))
		const c1 = rcol()
		const c2 = rcol()
		const start = desform(a.x, a.y)
		const end = desform(b.x, b.y)
		const gradient = ctx.createLinearGradient(start.x, start.y, end.x, end.y)
		gradient.addColorStop(0, rgba(c1, 80))
		gradient.addColorStop(1, rgba(c2, 80))
		ctx.strokeStyle = gradient
		ctx.beginPath()
		for (let i = 0; i <= cc; i++) {
			const v = i / cc
			const q = desform(p.lerp(a.x, b.x, v), p.lerp(a.y, b.y, v))
			if (i === 0) ctx.moveTo(q.x, q.y)
			else ctx.lineTo(q.x, q.y)
		}
		ctx.stroke()
	}

	const desform = (x: number, y: number): Vec => {
		const ang = p.noise(desAng + x * detAng, desAng + y * detAng) * p.TWO_PI * 3
		const des = p.noise(desDes + x * detDes, desDes + y * detDes) * 80
		return { x: x + Math.cos(ang) * des, y: y + Math.sin(ang) * des }
	}

	// Warped disc: one color on the rim fading to another at the center
	const disc = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const cc = p.floor(p.max(8, r * p.PI))
		const da = p.TWO_PI / cc
		const c1 = rcol()
		const c2 = rcol()
		const c = desform(x, y)
		const rim: Vec[] = []
		let reach = 0
		for (let i = 0; i <= cc; i++) {
			const q = desform(x + Math.cos(da * i) * r, y + Math.sin(da * i) * r)
			rim.push(q)
			reach += Math.hypot(q.x - c.x, q.y - c.y)
		}
		reach /= rim.length
		if (reach > 0) {
			const gradient = ctx.createRadialGradient(c.x, c.y, 0, c.x, c.y, reach)
			gradient.addColorStop(0, rgb(c2))
			gradient.addColorStop(1, rgb(c1))
			ctx.fillStyle = gradient
		} else {
			ctx.fillStyle = rgb(c1)
		}
		ctx.beginPath()
		for (let i = 0; i < rim.length; i++) {
			if (i === 0) ctx.moveTo(rim[i].x, rim[i].y)
			else ctx.lineTo(rim[i].x, rim[i].y)
		}
		ctx.closePath()
		ctx.fill()
	}

	const rgb = (c: Rgb): string => `rgb(${c[0]},${c[1]},${c[2]})`

	const rgba = (c: Rgb, alpha: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${alpha / 255})`

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mantas",
	})
}

new p5(sketch)
