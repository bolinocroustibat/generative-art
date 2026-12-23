import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

type Rgb = [number, number, number]
type Rect = { x: number; y: number; w: number; h: number }

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40

// Parameter checks slow the millions of p5 calls below to a crawl
p5.disableFriendlyErrors = true

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let post: p5.Shader
	let job: Generator<void> | null = null
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		palette = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	// The flow lines are drawn over several frames, then the post shader runs once
	p.draw = (): void => {
		if (!job) return
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			if (job.next().done) {
				job = null
				applyProcessingFilter(p, post)
				p.noLoop()
				ctx.canvas.dataset.done = "true"
				return
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(4, 0.5)
		ctx.canvas.dataset.done = "false"
		job = render()
		p.loop()
	}

	function* render(): Generator<void> {
		const w = p.width
		const h = p.height
		// The Processing sketch was 6500 x 6500 with strokeWeight(3)
		const span = p.min(w, h)
		unit = span / 6500
		const weight = 3 * unit
		const offset = 10 * unit

		ctx.lineCap = "round"
		ctx.lineJoin = "round"
		ctx.lineWidth = weight
		ctx.fillStyle = "#EDBFB7"
		ctx.fillRect(0, 0, w, h)

		const cc = p.floor(p.random(18, 60))
		const ss = span / cc

		const rects: Rect[] = []
		const c = p.floor(p.random(8, 30))
		for (let i = 0; i < c; i++) {
			let xx = p.random(w)
			let yy = p.random(h)
			const ww = span * p.random(0.05, 0.3)
			const hh = span * p.random(0.05, 0.3)
			xx -= xx % ss
			yy -= yy % ss
			rects.push({ x: xx, y: yy, w: ww, h: hh })
		}

		// Shadows of the blocks and of their wires to the center
		const shw = lerpRgb([237, 191, 183], [0, 0, 20], 0.08)
		ctx.fillStyle = rgba(shw, 255)
		ctx.strokeStyle = rgba(shw, 255)
		for (const r of rects) {
			centerRect(r.x + offset, r.y + offset, r.w, r.h)
			ctx.fill()
			lineRect(r.x + offset, r.y + offset, w * 0.5 + offset, h * 0.5 + offset)
		}

		// Dashed noise flow lines
		const det = (p.random(0.002, 0.01) * (960 / 6500)) / unit
		const des = p.random(10000)
		const cccc = Math.round((100 * (6500 / 960) * w * h) / (span * span))
		for (let i = 0; i < cccc; i++) {
			let xx = p.random(w)
			let yy = p.random(h)
			ctx.strokeStyle = rgba(rcol(), 120)
			ctx.beginPath()
			for (let j = 0; j < 3000; j++) {
				const a =
					(p.noise(des + xx * det, des + yy * det) +
						p.random(-0.0005, 0.0005)) *
					p.TAU *
					50
				const nx = xx + Math.cos(a) * unit
				const ny = yy + Math.sin(a) * unit
				const m = j % 20
				if (m === 0) ctx.moveTo(xx, yy)
				if (m < 16) ctx.lineTo(nx, ny)
				else if (m === 16) ctx.moveTo(nx, ny)
				xx = nx
				yy = ny
			}
			ctx.stroke()
			yield
		}

		// Grid of colored dots and faint grid lines
		const cols = p.ceil(w / ss)
		const rows = p.ceil(h / ss)
		const sss = Math.max(unit, Math.trunc(ss * 0.1))
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				ctx.fillStyle = rgba(rcol(), 255)
				centerRect(ss * (i + 0.5), ss * (j + 0.5), sss, sss)
				ctx.fill()
			}
		}

		ctx.strokeStyle = "rgba(255,255,255,0.157)"
		ctx.beginPath()
		for (let i = 1; i < cols; i++) {
			ctx.moveTo(i * ss, 0)
			ctx.lineTo(i * ss, h)
		}
		for (let i = 1; i < rows; i++) {
			ctx.moveTo(0, i * ss)
			ctx.lineTo(w, i * ss)
		}
		ctx.stroke()

		ctx.strokeStyle = "rgba(0,0,0,0.941)"
		for (const r of rects) lineRect(r.x, r.y, w * 0.5, h * 0.5)
		yield

		// Round markers split into colored slices
		const black: Rgb = [0, 0, 0]
		for (let i = 0; i < cc; i++) {
			let xx = p.random(w + ss)
			let yy = p.random(h + ss)
			xx -= xx % ss
			// The original subtracts xx % ss, which is already 0, from yy
			yy -= xx % ss
			const s = ss * p.floor(p.random(1, 3))
			ellipse(xx, yy, s, rgba(rcol(), 255))
			arc2(xx, yy, s, s * 1.6, black, 20, 0)

			const sub = 2 + p.floor(p.random(2)) * 2
			const da = p.TAU / sub
			const dd = p.floor(p.random(2)) * 0.5
			for (let j = 0; j < sub; j++) {
				ctx.fillStyle = rgba(rcol(), 255)
				ctx.beginPath()
				ctx.moveTo(xx, yy)
				ctx.arc(xx, yy, s * 0.5, da * (j + dd), da * (j + 1 + dd))
				ctx.closePath()
				ctx.fill()
			}
		}

		// Blocks: a checkerboard of four quarters in three distinct colors
		for (const r of rects) {
			const c1 = rcol()
			let c2 = rcol()
			let guard = 0
			while (same(c1, c2) && guard++ < 100) c2 = rcol()
			let c3 = rcol()
			guard = 0
			while ((same(c3, c1) || same(c3, c2)) && guard++ < 100) c3 = rcol()
			ctx.fillStyle = rgba(c1, 255)
			centerRect(r.x, r.y, r.w, r.h)
			ctx.fill()
			ctx.fillStyle = rgba(c2, 255)
			centerRect(r.x - r.w * 0.25, r.y - r.h * 0.25, r.w * 0.5, r.h * 0.5)
			ctx.fill()
			centerRect(r.x + r.w * 0.25, r.y + r.h * 0.25, r.w * 0.5, r.h * 0.5)
			ctx.fill()
			ctx.fillStyle = rgba(c3, 255)
			centerRect(r.x + r.w * 0.25, r.y - r.h * 0.25, r.w * 0.5, r.h * 0.5)
			ctx.fill()
			centerRect(r.x - r.w * 0.25, r.y + r.h * 0.25, r.w * 0.5, r.h * 0.5)
			ctx.fill()
		}

		// Flight paths: white dashed trails with a shadow, ending in an arrow head
		for (let i = 0; i < 10; i++) {
			let xx = p.random(w)
			let yy = p.random(h)
			const det2 = p.random(0.001) / unit
			const des2 = p.random(10000)
			const da = p.random(p.TAU)
			const d = p.random(20)
			const ccc = p.floor(p.random(80, 1000))
			let a = 0
			for (let j = 0; j < ccc; j++) {
				a =
					(p.noise(des2 + xx * det2, des2 + yy * det2) +
						p.random(-0.0005, 0.0005)) *
						p.TAU *
						d +
					da
				const val = j / ccc
				const nx = xx + Math.cos(a) * unit
				const ny = yy + Math.sin(a) * unit
				if (j % 20 < 16) {
					const off = 10 * val * unit
					ctx.strokeStyle = `rgba(0,0,0,${(30 * val) / 255})`
					segment(xx + off, yy + off, nx + off, ny + off)
					ctx.strokeStyle = `rgba(255,255,255,${val})`
					segment(xx, yy, nx, ny)
				}
				xx = nx
				yy = ny
			}
			arrowHead(xx + offset, yy + offset, a, "rgba(0,0,0,0.118)")
			arrowHead(xx, yy, a, rgba(rcol(), 255))
		}
	}

	const arrowHead = (x: number, y: number, a: number, style: string): void => {
		const b = a + p.PI
		ctx.fillStyle = style
		ctx.beginPath()
		ctx.moveTo(x + Math.cos(a) * 3 * unit, y + Math.sin(a) * 3 * unit)
		ctx.lineTo(
			x + Math.cos(b - 0.2) * 20 * unit,
			y + Math.sin(b - 0.2) * 20 * unit,
		)
		ctx.lineTo(x + Math.cos(b) * 16 * unit, y + Math.sin(b) * 16 * unit)
		ctx.lineTo(
			x + Math.cos(b + 0.2) * 20 * unit,
			y + Math.sin(b + 0.2) * 20 * unit,
		)
		ctx.closePath()
		ctx.fill()
	}

	const segment = (x1: number, y1: number, x2: number, y2: number): void => {
		ctx.beginPath()
		ctx.moveTo(x1, y1)
		ctx.lineTo(x2, y2)
		ctx.stroke()
	}

	// Elbow wire between two points, bending along the longer axis
	const lineRect = (x1: number, y1: number, x2: number, y2: number): void => {
		const cx = (x1 + x2) * 0.5
		const cy = (y1 + y2) * 0.5
		const dw = Math.abs(x2 - x1)
		const dh = Math.abs(y2 - y1)
		ctx.beginPath()
		if (dw > dh) {
			ctx.moveTo(x1, y1)
			ctx.lineTo(cx, y1)
			ctx.lineTo(cx, y2)
			ctx.lineTo(x2, y2)
		} else {
			ctx.moveTo(x1, y1)
			ctx.lineTo(x1, cy)
			ctx.lineTo(x2, cy)
			ctx.lineTo(x2, y2)
		}
		ctx.stroke()
	}

	// rectMode(CENTER) rectangle path
	const centerRect = (x: number, y: number, w: number, h: number): void => {
		ctx.beginPath()
		ctx.rect(x - w * 0.5, y - h * 0.5, w, h)
	}

	const ellipse = (x: number, y: number, d: number, style: string): void => {
		ctx.fillStyle = style
		ctx.beginPath()
		ctx.arc(x, y, Math.abs(d) * 0.5, 0, p.TWO_PI)
		ctx.fill()
	}

	// Full ring between diameters s1 and s2, fading from alpha alp1 to alp2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, p.TWO_PI)
		if (inner > 0) ctx.arc(x, y, inner, p.TWO_PI, 0, true)
		ctx.fill("evenodd")
	}

	const rgba = (col: Rgb, alpha: number): string => {
		const a = Math.min(Math.max(alpha, 0), 255) / 255
		return `rgba(${col[0]},${col[1]},${col[2]},${a})`
	}

	const lerpRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]

	const same = (a: Rgb, b: Rgb): boolean =>
		a[0] === b[0] && a[1] === b[1] && a[2] === b[2]

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mapfly",
	})
}

new p5(sketch)
