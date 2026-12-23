import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40

// Parameter checks slow the millions of p5 calls below to a crawl
p5.disableFriendlyErrors = true

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let job: Generator<void> | null = null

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

	// The noise lines are drawn over several frames; the random state carries over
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
		const unit = span / 960

		ctx.fillStyle = "#DDD3C9"
		ctx.fillRect(0, 0, w, h)

		const cc = p.floor(p.random(2, 17 * p.random(0.2, 1)))
		const ss = span / cc
		const cols = p.ceil(w / ss)
		const rows = p.ceil(h / ss)
		const black: Rgb = [0, 0, 0]

		for (let jj = 0; jj < rows; jj++) {
			for (let ii = 0; ii < cols; ii++) {
				const xx = ii * ss
				const yy = jj * ss
				ctx.fillStyle = rgba(rcol(), 255)
				ctx.fillRect(xx, yy, ss, ss)

				let c = p.floor(p.random(1, 13))
				const s = ss / c

				const des = p.random(1) < 0.5
				if (des) c += 1

				// Half and quarter circles on the cell borders when the grid is shifted
				const angles = (i: number, j: number): [number, number] => {
					let a1 = 0
					let a2 = p.TAU
					if (des) {
						if (i === 0) {
							a1 = p.PI * 1.5
							a2 = p.PI * 2.5
						}
						if (j === 0) {
							a1 = 0
							a2 = p.PI
							if (i === 0) a2 = p.PI * 0.5
						}
					}
					return [a1, a2]
				}

				const amp = p.random(0.5, 1)
				for (let i = 0; i < c; i++) {
					for (let j = 0; j < c; j++) {
						const x = xx + s * (i + (des ? 0 : 0.5))
						const y = yy + s * (j + (des ? 0 : 0.5))
						const [a1, a2] = angles(i, j)
						arc2(x, y, s * amp, s * amp * 1.4, a1, a2, black, 10, 0)
					}
				}

				const col2 = rcol()
				const amp2 = amp * p.random(0.1, 0.9)
				for (let i = 0; i < c; i++) {
					for (let j = 0; j < c; j++) {
						const x = xx + s * (i + (des ? 0 : 0.5))
						const y = yy + s * (j + (des ? 0 : 0.5))
						const [a1, a2] = angles(i, j)
						pie(x, y, s * amp, a1, a2, col2)
						pie(x, y, s * amp2, a1, a2, rcol())
					}
				}
			}
		}
		yield

		// Noise flow lines over the whole grid
		const des = p.random(10000)
		const det = p.random(0.002) / unit
		ctx.lineCap = "butt"
		ctx.lineJoin = "miter"
		ctx.lineWidth = unit
		p.noiseDetail(1, 0.5)
		const count = p.round((5000 * w * h) / (span * span))
		const margin = 100 * unit
		for (let i = 0; i < count; i++) {
			let x = p.random(-margin, w + margin)
			let y = p.random(-margin, h + margin)
			ctx.strokeStyle = rgba(rcol(), p.random(250))
			for (let k = 0; k < 20; k++) {
				ctx.beginPath()
				for (let j = 0; j < 200; j++) {
					const ang = p.noise(des + x * det, des + y * det) * p.TWO_PI * 2
					if (j === 0) ctx.moveTo(x, y)
					else ctx.lineTo(x, y)
					x += Math.cos(ang) * unit
					y += Math.sin(ang) * unit
				}
				ctx.stroke()
			}
			yield
		}
	}

	// Processing's arc() with a fill and no stroke: a pie slice
	const pie = (
		x: number,
		y: number,
		d: number,
		a1: number,
		a2: number,
		col: Rgb,
	): void => {
		ctx.fillStyle = rgba(col, 255)
		ctx.beginPath()
		ctx.moveTo(x, y)
		ctx.arc(x, y, d * 0.5, a1, a2)
		ctx.closePath()
		ctx.fill()
	}

	// Ring sector between diameters s1 and s2, fading from alpha alp1 to alp2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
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
		if (a2 - a1 >= p.TWO_PI) {
			ctx.arc(x, y, outer, 0, p.TWO_PI)
			if (inner > 0) ctx.arc(x, y, inner, p.TWO_PI, 0, true)
			ctx.fill("evenodd")
			return
		}
		ctx.arc(x, y, outer, a1, a2)
		if (inner > 0) ctx.arc(x, y, inner, a2, a1, true)
		else ctx.lineTo(x, y)
		ctx.closePath()
		ctx.fill()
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
		algorithmName: "minerales",
	})
}

new p5(sketch)
