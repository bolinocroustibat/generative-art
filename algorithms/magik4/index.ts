import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

type Rgb = [number, number, number]

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 50

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let post: p5.Shader
	let job: Generator<void, void, void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	// The ribbons take a while: draw them over several frames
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
		ctx.canvas.dataset.done = "false"
		job = paint()
		p.loop()
	}

	function* paint(): Generator<void, void, void> {
		p.background(rgb(rcol()))

		// Circles of various sizes that do not overlap
		const points: [number, number, number][] = []
		for (let i = 0; i < 1000; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.width * p.random(0.02, 0.12)
			let add = true
			for (const [ox, oy, os] of points) {
				if (p.dist(x, y, ox, oy) < (s + os) * 0.5) {
					add = false
					break
				}
			}
			if (add) points.push([x, y, s])
		}

		// A small ribbon starts at each circle
		ctx.lineWidth = 1
		ctx.lineCap = "round"
		for (const [px, py, pz] of points) {
			const amp = p.random(0.01)
			let x1 = px + p.random(-pz, pz) * amp
			let y1 = py + p.random(-pz, pz) * amp
			let x2 = px + p.random(-pz, pz) * amp
			let y2 = py + p.random(-pz, pz) * amp
			const det1 = p.random(0.2) * p.random(1) * p.random(1)
			const des1 = p.random(1000)
			const det2 = p.random(0.2) * p.random(1) * p.random(1)
			const des2 = p.random(1000)

			x1 = p.lerp(x1, x2, 0.92)
			x2 = p.lerp(x2, x1, 0.92)
			y1 = p.lerp(y1, y2, 0.92)
			y2 = p.lerp(y2, y1, 0.92)

			const amp1 = p.random(10)
			const amp2 = p.random(10)

			const ic = p.random(rgbColors.length)
			const dc =
				p.random(0.006) * p.random(0.1, 1) * p.random(0.1, 1) * p.random(0.1, 1)

			const vel = 0.071 * p.random(0.5, 2)
			const lar = p.random(1000, 10000)

			for (let i = 0; i < lar; i++) {
				const dark = Math.cos(i * p.PI * 0.1) * 0.16 + 0.16
				const c = getColor(ic + dc * i)
				ctx.strokeStyle = rgb([
					c[0] * (1 - dark),
					c[1] * (1 - dark),
					c[2] * (1 - dark),
				])
				segment(x1, y1, x2, y2)

				const ang1 =
					simplexNoise(des1 + x1 * det1, des1 + y1 * det1) * p.TWO_PI * amp1
				const ang2 =
					simplexNoise(des2 + x2 * det2, des2 + y2 * det2) * p.TWO_PI * amp2

				const ax1 = x1
				const ay1 = y1
				const ax2 = x2
				const ay2 = y2
				x1 += Math.cos(ang1) * vel
				y1 += Math.sin(ang1) * vel
				x2 += Math.cos(ang2) * vel
				y2 += Math.sin(ang2) * vel
				if (i < lar - 2) {
					ctx.strokeStyle = "rgba(255,255,255,0.98)"
					segment(ax1, ay1, x1, y1)
					ctx.strokeStyle = "rgba(0,0,0,0.157)"
					segment(ax2, ay2, x2, y2)
				}
			}

			yield
		}
	}

	const segment = (x1: number, y1: number, x2: number, y2: number): void => {
		ctx.beginPath()
		ctx.moveTo(x1, y1)
		ctx.lineTo(x2, y2)
		ctx.stroke()
	}

	const rgb = (c: Rgb): string => `rgb(${c[0]},${c[1]},${c[2]})`

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % n
		const c1 = rgbColors[p.floor(v % n)]
		const c2 = rgbColors[p.floor((v + 1) % n)]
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
		algorithmName: "magik4",
	})
}

new p5(sketch)
