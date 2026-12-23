import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 50

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let job: Generator<void, void, void> | null = null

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

	// Each rosette holds thousands of sectors: draw them over several frames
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
		p.background("#DDD3C9")
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.canvas.dataset.done = "false"
		job = paint()
		p.loop()
	}

	function* paint(): Generator<void, void, void> {
		const cc = p.floor(p.random(8, p.random(30)))
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)

		// Dot grid
		ctx.fillStyle = "rgba(0,0,0,0.078)"
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cc; i++) {
				ctx.fillRect(i * ss - 2, j * ss - 2, 3, 3)
			}
		}

		const c = p.floor(cc * p.random(3))
		for (let i = 0; i < c; i++) {
			const xx = p.floor(p.random(cc)) * ss
			const yy = p.floor(p.random(rows)) * ss
			arc2(xx, yy, ss * 10, ss * 6, 0, p.TWO_PI, rcol(), 20, 0)
			arc2(xx, yy, ss * 5, ss * 3, 0, p.TWO_PI, rcol(), 40, 0)

			// Rosette of thin sectors, ring after ring, slowly twisting
			const sub = p.floor(p.random(20, 120))
			const div = p.floor(p.random(20, 120))
			const da = (p.TWO_PI / sub) * p.random(0.4)
			let ang = p.random(p.TWO_PI)
			for (let k = 0; k < div; k++) {
				const amp1 = ss * p.map(k, 0, div, 10, 0)
				const amp2 = ss * p.map(k + 1, 0, div, 10, 0)
				for (let j = 0; j < sub; j++) {
					const a1 = j * da + ang
					const a2 = (j + 1) * da + ang
					arc2(xx, yy, amp1, amp2, a1, a2, rcol(), 0, 30)
					arc2(xx, yy, amp1, amp2, a1, a2, rcol(), 20, 0)
					const col = rcol()
					const alpha = p.random(220, 240)
					arc2(
						xx,
						yy,
						amp1,
						amp2,
						(j + 0.4) * da + ang,
						(j + 0.6) * da + ang,
						col,
						alpha,
						0,
					)
				}
				ang += p.random(-0.1, 0.1)
				if (k % 10 === 9) yield
			}

			// A few rays
			const ccc = p.floor(p.random(5))
			for (let j = 0; j < ccc; j++) {
				const a1 = p.random(p.TWO_PI)
				const a2 = a1 + p.random(0.2)
				const ma = (a1 + a2) * 0.5
				arc2(xx, yy, ss * 10, 0, a1, a2, rcol(), 240, 80)
				arc2(xx, yy, ss * 10, 0, a1 - 0.05, a2 + 0.05, rcol(), 40, 120)
				ctx.strokeStyle = rgba(rcol(), 220)
				ctx.lineWidth = 1
				ctx.beginPath()
				ctx.moveTo(xx, yy)
				ctx.lineTo(xx + Math.cos(ma) * ss * 5, yy + Math.sin(ma) * ss * 5)
				ctx.stroke()
			}

			// Eye
			ctx.strokeStyle = "rgba(0,0,0,0.008)"
			disc(xx, yy, ss * 3, rgba(rcol(), 80))
			disc(xx, yy, ss, rgba(rcol(), 255))
			disc(xx, yy, ss * 0.5, rgba(rcol(), 255))
			yield
		}
	}

	const disc = (x: number, y: number, s: number, fill: string): void => {
		ctx.fillStyle = fill
		ctx.beginPath()
		ctx.arc(x, y, s * 0.5, 0, p.TWO_PI)
		ctx.fill()
		ctx.stroke()
	}

	// Annular sector between diameters s1 (alpha alp1) and s2 (alpha alp2), with a radial fade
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
		const r1 = Math.abs(s1) * 0.5
		const r2 = Math.abs(s2) * 0.5
		if (r1 === r2 || a1 === a2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, a1, a2)
		if (inner > 0) ctx.arc(x, y, inner, a2, a1, true)
		else ctx.lineTo(x, y)
		ctx.closePath()
		ctx.fill()
	}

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
		algorithmName: "mansada",
	})
}

new p5(sketch)
