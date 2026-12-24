import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40

// Parameter checks slow the many p5 calls below to a crawl
p5.disableFriendlyErrors = true

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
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
		seed = p.floor(p.random(999999))
		generate()
	}

	// The hair layer is drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (!job) return
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			if (job.next().done) {
				job = null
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
		// The Processing sketch was 960 x 960
		const span = p.min(w, h)
		unit = span / 960

		ctx.fillStyle = "#FFFFFF"
		ctx.fillRect(0, 0, w, h)

		yield* pelos()

		const cc = p.floor(p.random(6, p.random(12, 40) * p.random(0.5, 1)))
		const ss = span / cc

		const det = p.random(0.01) / unit
		const des = p.random(1000)
		const det2 = p.random(0.01) / unit
		p.random(1000)
		const det3 = p.random(0.01) / unit
		const des3 = p.random(1000)
		p.random(0.01)
		p.random(1000)

		p.noiseDetail(2, 0.5)
		const pwr = p.random(1, 5)
		const half = 0.5 * unit

		// Raised tiles: a shadow, a thin frame, a black extrusion and a colored face
		const cols = p.ceil(w / ss)
		const rows = p.ceil(h / ss)
		ctx.lineWidth = unit
		for (let j = -2; j < rows + 2; j++) {
			for (let i = -2; i < cols + 2; i++) {
				const xx = (i + 0.5) * ss
				const yy = (j + 0.5) * ss

				// The original samples this noise with des instead of des2
				const sss = ss * (0.1 + p.noise(des + xx * det2, des + yy * det2) * 0.9)
				const s = Math.trunc(sss * 0.5)
				const dd = Math.trunc(
					p.noise(des + xx * det, des + yy * det) ** pwr * ss * 3,
				)

				ctx.fillStyle = "rgba(0,0,0,0.031)"
				centerRect(xx - half, yy - half, s * 1.2, s * 1.2)
				ctx.fill()

				ctx.strokeStyle = "rgb(240,240,240)"
				centerRect(xx - half, yy - half, s * 1.8, s * 1.8)
				ctx.stroke()

				if (p.noise(des3 + xx * det3, des3 + yy * det3) < 0.2) continue

				ctx.fillStyle = "#000000"
				ctx.beginPath()
				ctx.moveTo(xx + s * 0.5 - dd, yy - s * 0.5 - dd)
				ctx.lineTo(xx + s * 0.5, yy - s * 0.5)
				ctx.lineTo(xx + s * 0.5, yy + s * 0.5)
				ctx.lineTo(xx - s * 0.5, yy + s * 0.5)
				ctx.lineTo(xx - s * 0.5 - dd, yy + s * 0.5 - dd)
				ctx.closePath()
				ctx.fill()

				ctx.fillStyle = rgba(rcol(), 255)
				ctx.strokeStyle = "rgba(240,240,240,0.04)"
				centerRect(xx - dd - half, yy - dd - half, s, s)
				ctx.fill()
				ctx.stroke()
			}
		}
		yield

		// Hatched rectangles snapped to the grid
		const ccc = p.floor(cc * p.random(0.2, 2))
		for (let i = 0; i < ccc; i++) {
			const ww = ss * p.floor(p.random(1, cc * 0.3))
			const hh = ss * p.floor(p.random(1, cc * 0.3))
			let xx = p.random(-ww, w + ww + ss)
			let yy = p.random(-hh, h + hh + ss)
			xx -= xx % ss
			yy -= yy % ss

			ctx.strokeStyle = "rgba(0,0,0,0.016)"
			ctx.fillStyle = "rgba(0,0,0,0.031)"
			ctx.beginPath()
			ctx.rect(xx, yy, ww, hh)
			ctx.fill()
			ctx.stroke()

			const s = p.floor(p.random(4, p.random(4, 16))) * unit
			const dir = p.floor(p.random(2))

			ctx.strokeStyle = rgba(rcol(), 80)
			const m = 3 * unit
			rectLines(xx + m, yy + m, ww - 2 * m, hh - 2 * m, s, dir, p.random(1))
			if (p.random(1) < 0.5) {
				rectLines(
					xx + m,
					yy + m,
					ww - 2 * m,
					hh - 2 * m,
					s,
					(dir + 1) % 2,
					p.random(1),
				)
			}
		}
	}

	// Hundreds of thousands of short noise-oriented strokes
	function* pelos(): Generator<void> {
		const w = p.width
		const h = p.height
		const des01 = p.random(1000)
		const det01 = p.random(0.01) / unit
		const des02 = p.random(1000)
		const det02 = p.random(0.01) / unit
		const des03 = p.random(1000)
		const det03 = p.random(0.01) / unit
		const des04 = p.random(1000)
		const det04 = p.random(0.006) / unit
		const count = Math.round((300000 * w * h) / (960 * 960 * unit * unit))
		const margin = 20 * unit
		ctx.lineCap = "round"
		for (let i = 0; i < count; i++) {
			const xx = p.random(-margin, w + margin)
			const yy = p.random(-margin, h + margin)
			const anc = p.noise(des03 + xx * det03, des03 + yy * det03) * 2
			const index = Math.trunc(
				p.noise(des04 + xx * det04, des04 + yy * det04) * palette.length * 3,
			)
			const an = p.noise(des01 + xx * det01, des01 + yy * det01) * p.TAU * 2
			const dd =
				p.noise(des02 + xx * det02, des02 + yy * det02) * anc * 40 * unit
			ctx.lineWidth = anc * unit
			ctx.strokeStyle = rgba(palette[index % palette.length], 60)
			ctx.beginPath()
			ctx.moveTo(xx, yy)
			ctx.lineTo(xx + Math.cos(an) * dd, yy + Math.sin(an) * dd)
			ctx.stroke()
			if (i % 4000 === 0) yield
		}
		ctx.lineCap = "butt"
		ctx.lineWidth = unit
	}

	// Diagonal hatching clipped to a rectangle, in one of two directions
	const rectLines = (
		x: number,
		y: number,
		w: number,
		h: number,
		s: number,
		dir: number,
		tt: number,
	): void => {
		const des = s * tt
		const line = (x1: number, y1: number, x2: number, y2: number): void => {
			ctx.beginPath()
			ctx.moveTo(x1, y1)
			ctx.lineTo(x2, y2)
			ctx.stroke()
		}
		const big = Math.max(w, h)
		const small = Math.min(w, h)
		if (dir === 0) {
			for (let i = des; i < big; i += s) {
				const difw = p.constrain(i - w, 0, h)
				const difh = p.constrain(i - h, 0, w)
				line(x + i - difw, y + difw, x + difh, y + i - difh)
			}
			for (let i = s - ((big - des) % s); i < small; i += s) {
				const dw = p.constrain(w - h, 0, h + w)
				const dh = p.constrain(h - w, 0, h + w)
				line(x + dw + i, y + h, x + w, y + dh + i)
			}
		}
		if (dir === 1) {
			for (let i = des; i < big; i += s) {
				const difw = p.constrain(i - w, 0, h)
				const difh = p.constrain(i - h, 0, w)
				line(x + w - i + difw, y + difw, x + w - difh, y + i - difh)
			}
			for (let i = s - ((big - des + s) % s); i < small; i += s) {
				const dh = p.constrain(h - w, 0, h + w)
				const dw = p.constrain(w - h, 0, h + w)
				line(x + w - dw - i, y + h, x, y + dh + i)
			}
		}
	}

	// rectMode(CENTER) rectangle path
	const centerRect = (x: number, y: number, w: number, h: number): void => {
		ctx.beginPath()
		ctx.rect(x - w * 0.5, y - h * 0.5, w, h)
	}

	const rgba = (col: Rgb, alpha: number): string => {
		const a = Math.min(Math.max(alpha, 0), 255) / 255
		return `rgba(${col[0]},${col[1]},${col[2]},${a})`
	}

	const rcol = (): Rgb => palette[p.floor(p.random(palette.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "metemete",
	})
}

new p5(sketch)
