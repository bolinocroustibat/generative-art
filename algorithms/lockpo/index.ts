import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Time spent drawing paths per frame, in milliseconds
const FRAME_BUDGET = 50

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let job: Generator<void, void, void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// A CPU-backed context: long paths raster faster in software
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

	// The 1000 paths take a while: draw them over several frames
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
		p.background(colors[p.floor(p.random(colors.length))])
		p.noiseDetail(1)
		ctx.canvas.dataset.done = "false"
		job = paths()
		p.loop()
	}

	function* paths(): Generator<void, void, void> {
		const xs = new Float32Array(10000)
		const ys = new Float32Array(10000)
		for (let i = 0; i < 1000; i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			const des = p.random(10000)
			const det = p.random(0.1) * p.random(0.1, 1)
			for (let j = 0; j < 10000; j++) {
				const ang = p.noise(des + x * det, des + y * det) * p.TWO_PI * 20
				xs[j] = x
				ys[j] = y
				x += p.cos(ang)
				y += p.sin(ang)
			}
			const col = getColor(p.random(rgbColors.length))

			// Shadow
			ctx.lineWidth = 1
			ctx.strokeStyle = "rgba(0,0,0,0.118)"
			trace(xs, ys, 1)

			const cc = Math.trunc(p.random(-2, 4))
			for (let j = 0; j < cc; j++) {
				const k = p.floor(p.random(xs.length))
				const ss = p.random(80)
				dot(xs[k] + 1, ys[k] + 1, ss, "rgba(0,0,0,0.078)")
				dot(xs[k], ys[k], ss, rgb(col))
			}

			ctx.strokeStyle = rgb(col)
			trace(xs, ys, 0)
			yield
		}
	}

	const trace = (xs: Float32Array, ys: Float32Array, offset: number): void => {
		ctx.beginPath()
		ctx.moveTo(xs[0] + offset, ys[0] + offset)
		for (let j = 1; j < xs.length; j++) {
			ctx.lineTo(xs[j] + offset, ys[j] + offset)
		}
		ctx.stroke()
	}

	const dot = (x: number, y: number, s: number, fill: string): void => {
		ctx.fillStyle = fill
		ctx.beginPath()
		ctx.arc(x, y, s * 0.5, 0, p.TWO_PI)
		ctx.fill()
	}

	const rgb = (c: Rgb): string => `rgb(${c[0]},${c[1]},${c[2]})`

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
		algorithmName: "lockpo",
	})
}

new p5(sketch)
