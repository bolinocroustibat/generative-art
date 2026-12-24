import p5 from "p5"
import {
	type DelaunayPoint,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// The 960 px original is scaled to the short side of the canvas; counts follow the area.
// Per-vertex fills become linear gradients (exact for a triangle or for a quad with two flat
// edges), and the flow lines' per-vertex strokes become one colored segment per step.
type Point = DelaunayPoint
type Triangle = { a: Point; b: Point; c: Point }

const triangulate = (points: Point[]): Triangle[] =>
	triangulatePoints(points).map(([a, b, c]) => ({ a, b, c }))

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let buffer: HTMLCanvasElement
	let steps: Generator<void, void, void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		// Hundreds of thousands of small shapes rasterize much faster on a CPU-backed canvas
		buffer = document.createElement("canvas")
		buffer.width = p.width * p.pixelDensity()
		buffer.height = p.height * p.pixelDensity()
		const bufferContext = buffer.getContext("2d", { willReadFrequently: true })
		if (!bufferContext) throw new Error("No 2D context")
		ctx = bufferContext
		const colors = await getColorPalette()
		palette = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		steps = build()
		canvasElement().dataset.done = "false"
		p.loop()
	}

	// Draws over several frames: the dots and flow lines are too many for one
	p.draw = (): void => {
		if (!steps) return
		const scale = (p.pixelDensity() * p.min(p.width, p.height)) / 960
		ctx.setTransform(scale, 0, 0, scale, 0, 0)
		const start = performance.now()
		while (performance.now() - start < 40) {
			if (steps.next().done) {
				present()
				steps = null
				canvasElement().dataset.done = "true"
				p.noLoop()
				return
			}
		}
		present()
	}

	const canvasElement = (): HTMLCanvasElement =>
		(p.drawingContext as CanvasRenderingContext2D).canvas

	// Copies the buffer to the visible canvas
	const present = (): void => {
		const main = p.drawingContext as CanvasRenderingContext2D
		main.save()
		main.setTransform(1, 0, 0, 1, 0, 0)
		main.drawImage(buffer, 0, 0)
		main.restore()
	}

	const build = function* (): Generator<void, void, void> {
		// As in the original, the background is picked before the seed is set
		const back = rcol()
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const unit = p.min(p.width, p.height) / 960
		const w = p.width / unit
		const h = p.height / unit
		const area = (w * h) / (960 * 960)

		ctx.fillStyle = css(back, 255)
		ctx.fillRect(0, 0, w, h)
		ctx.lineWidth = 1

		verticalGradient(0, h / 2, rcol(), rcol(), w)

		const des = p.random(1000)
		const det = p.random(0.01)
		const desCol = p.random(1000)
		let detCol = p.random(0.0003, 0.001)

		verticalGradient(h / 2, h, rcol(), rcol(), w)

		const dots = p.round(300000 * area)
		for (let i = 0; i < dots; i++) {
			if (i % 5000 === 4999) yield
			const x = p.random(w)
			const y = h / 2 + p.random(h / 2) * p.random(1)
			const amp = p.map(y, h / 2, h, 0.1, 1)
			const s = p.map(
				p.noise(des + x * det, des + y * det),
				0,
				1,
				1 * amp,
				8 * amp,
			)
			ctx.fillStyle = "rgba(0,0,0,0.0235)"
			fillEllipse(x + s * 0.2, y + s * 0.2, s * 2, s)
			ctx.fillStyle = css(
				getColor(
					p.noise(desCol + x * detCol, desCol + (y * detCol) / (amp * 2)) * 20,
				),
				80,
			)
			fillEllipse(x, y, s * 2, s)
		}

		let cc = 40
		let ss = 960 / cc
		detCol = p.random(0.004, 0.012)
		const amp = p.random(0.2, 0.4) * 0.4
		for (let yy = 0; yy <= h; yy += ss) {
			for (let xx = 0; xx <= w; xx += ss) {
				ctx.fillStyle = "rgba(0,0,0,0.157)"
				// The original passes ss * amp + 0 - 4 as the height: Processing flips the negative size
				fillEllipse(xx + 1, yy + 1, ss * amp + 0.4, Math.abs(ss * amp - 4))
				ctx.fillStyle = css(
					getColor(p.noise(desCol + xx * detCol, desCol + yy * detCol) * 30),
					255,
				)
				fillEllipse(xx, yy, ss * amp, ss * amp)
				if (p.random(1) < 0.15) {
					ctx.strokeStyle = "rgba(255,255,255,0.0784)"
					strokeEllipse(xx, yy, ss * 2, ss * 2)
				}
				if (p.random(1) < 0.15) {
					ctx.strokeStyle = "rgba(255,255,255,0.157)"
					strokeEllipse(xx, yy, ss, ss)
				}
			}
		}

		const detAng = p.random(0.002, 0.006)
		const desAng = p.random(10000)
		const detAmp = p.random(0.0004, 0.0008) * 3
		const desAmp = p.random(100000)

		cc *= 5
		ss = 960 / cc
		detCol = p.random(0.004, 0.012) * 10
		const desZ = p.random(0.01)
		const cols = p.floor(w / ss)
		const rows = p.floor(h / ss)
		for (let j = 0; j <= rows; j++) {
			yield
			for (let i = 0; i <= cols; i++) {
				let xx = i * ss
				let yy = j * ss
				const ampCC =
					p.noise(desAmp + xx * detAmp, desAmp + yy * detAmp) ** 0.8 * 2 - 1
				const ccc = Math.trunc(80 * ampCC)
				for (let k = 0; k < ccc; k++) {
					const ang =
						p.noise(desAng + xx * detAng, desAng + yy * detAng, k * desZ) *
						p.TAU *
						2
					const px = xx
					const py = yy
					xx += p.cos(ang)
					yy += p.sin(ang)
					const alp = p.map(k, 0, ccc, 1, 0) ** 0.5 * 120
					ctx.strokeStyle = css(
						getColor(
							p.noise(desCol + xx * detCol, desCol + yy * detCol, k * desZ) * 8,
						),
						alp,
					)
					ctx.beginPath()
					ctx.moveTo(px, py)
					ctx.lineTo(xx, yy)
					ctx.stroke()
				}
			}
		}

		cc /= 5
		ss = 960 / cc
		const gridCols = p.floor(w / ss)
		const gridRows = p.floor(h / ss)
		const pointCount = p.round(cc * area)
		const points: { x: number; y: number; s: number }[] = []
		for (let i = 0; i < pointCount; i++) {
			const xx = p.floor(p.random(gridCols + 1)) * ss
			const yy = p.floor(p.random(gridRows + 1)) * ss
			const s = ss * p.floor(p.random(1, 6))
			points.push({ x: xx, y: yy, s })
		}

		// The triangulation needs distinct points
		const unique = new Map<string, Point>()
		for (const point of points) {
			unique.set(`${point.x},${point.y}`, { x: point.x, y: point.y })
		}
		const triangles = triangulate([...unique.values()])
		ctx.strokeStyle = "rgba(0,0,0,0.0784)"
		for (const { a, b, c } of triangles) {
			const alphas = [p.random(40), p.random(40), p.random(40)]
			ctx.fillStyle = triangleGradient(a, b, c, alphas)
			ctx.beginPath()
			ctx.moveTo(a.x, a.y)
			ctx.lineTo(b.x, b.y)
			ctx.lineTo(c.x, c.y)
			ctx.closePath()
			ctx.fill()
			ctx.stroke()
		}

		for (const { x, y, s } of points) {
			const col = rcol()
			ctx.fillStyle = css(col, 10)
			fillEllipse(x, y, s, s)
			ring(x, y, s, s * 0.92, css(col, 255))
			ring(x, y, 0, s * 0.2, "rgb(0,0,0)")
			ring(x, y, 0, s * 0.15, css(col, 255))
			ring(x, y, 0, s * 0.025, "rgb(255,255,255)")
		}
	}

	const verticalGradient = (
		y1: number,
		y2: number,
		c1: Rgb,
		c2: Rgb,
		w: number,
	): void => {
		const gradient = ctx.createLinearGradient(0, y1, 0, y2)
		gradient.addColorStop(0, css(c1, 255))
		gradient.addColorStop(1, css(c2, 255))
		ctx.fillStyle = gradient
		ctx.fillRect(0, y1, w, y2 - y1)
	}

	// White fill whose alpha is the affine interpolation of the three vertex alphas
	const triangleGradient = (
		a: Point,
		b: Point,
		c: Point,
		alphas: number[],
	): string | CanvasGradient => {
		const ux = b.x - a.x
		const uy = b.y - a.y
		const vx = c.x - a.x
		const vy = c.y - a.y
		const det = ux * vy - uy * vx
		const da = (alphas[1] - alphas[0]) / 255
		const db = (alphas[2] - alphas[0]) / 255
		const gx = (da * vy - db * uy) / det
		const gy = (db * ux - da * vx) / det
		const g2 = gx * gx + gy * gy
		if (!Number.isFinite(g2) || g2 < 1e-12) {
			return `rgba(255,255,255,${alphas[0] / 255})`
		}
		// Points where the interpolated alpha is 0 and 1
		const a0 = alphas[0] / 255
		const sx = a.x - (a0 * gx) / g2
		const sy = a.y - (a0 * gy) / g2
		const gradient = ctx.createLinearGradient(
			sx,
			sy,
			sx + gx / g2,
			sy + gy / g2,
		)
		gradient.addColorStop(0, "rgba(255,255,255,0)")
		gradient.addColorStop(1, "rgba(255,255,255,1)")
		return gradient
	}

	const fillEllipse = (x: number, y: number, ew: number, eh: number): void => {
		ctx.beginPath()
		ctx.ellipse(x, y, ew / 2, eh / 2, 0, 0, Math.PI * 2)
		ctx.fill()
	}

	const strokeEllipse = (
		x: number,
		y: number,
		ew: number,
		eh: number,
	): void => {
		ctx.beginPath()
		ctx.ellipse(x, y, ew / 2, eh / 2, 0, 0, Math.PI * 2)
		ctx.stroke()
	}

	// Solid ring between diameters s1 and s2, like the original's arc2 with equal alphas
	const ring = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		style: string,
	): void => {
		const inner = Math.min(s1, s2) / 2
		const outer = Math.max(s1, s2) / 2
		ctx.fillStyle = style
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, Math.PI * 2)
		if (inner > 0) {
			ctx.moveTo(x + inner, y)
			ctx.arc(x, y, inner, 0, Math.PI * 2, true)
		}
		ctx.fill()
	}

	const css = (col: Rgb, alpha: number): string =>
		`rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${alpha / 255})`

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

	const getColor = (value: number): Rgb => {
		const n = palette.length
		const v = Math.abs(value) % n
		const c1 = palette[Math.floor(v) % n]
		const c2 = palette[Math.floor(v + 1) % n]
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
		algorithmName: "seaa",
	})
}

new p5(sketch)
