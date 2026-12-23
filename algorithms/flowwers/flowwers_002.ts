import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	// The Processing sketch was 960 x 960
	let unit = 1
	let job: Generator<void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// A CPU-backed context: many small paths raster faster in software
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

	// The image is drawn over several frames; the random state carries over between them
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
		unit = p.min(p.width, p.height) / 960
		ctx.canvas.dataset.done = "false"
		job = paint()
		p.loop()
	}

	function* paint(): Generator<void> {
		ctx.fillStyle = "#0B0B0B"
		ctx.fillRect(0, 0, p.width, p.height)
		const veil = ctx.createLinearGradient(0, 0, 0, p.height)
		veil.addColorStop(0, "rgba(131,121,84,0)")
		veil.addColorStop(1, `rgba(131,121,84,${40 / 255})`)
		ctx.fillStyle = veil
		ctx.fillRect(0, 0, p.width, p.height)

		p.noiseSeed(seed)
		p.randomSeed(seed)

		const area = (p.width * p.height) / (960 * 960 * unit * unit)
		const c = 20
		const ss = 60 * unit
		for (let i = 0; i < c; i++) {
			yield* hojas(
				p.round(p.floor(p.random(80, 400)) * area),
				960 * unit * 0.04 * p.map(i, 0, c, 0.2, 1),
			)

			let x = p.random(p.width)
			let y = p.random(p.height)
			x -= x % ss
			y -= y % ss
			let s = 960 * unit * p.random(0.7) * p.random(0.2, 1)
			s -= s % ss
			ctx.fillStyle = rgba(rcol(), 255)
			ctx.fillRect(x - s / 2, y - s / 2, s, s)
		}

		for (let i = 0; i < c; i++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			x -= x % ss
			y -= y % ss
			const s = 960 * unit * p.random(0.1) * p.random(0.2, 1)
			rcol()
			const a = p.random(p.TAU)
			ctx.fillStyle = "rgb(0,150,60)"
			pie(x, y, s, a, a + p.PI * 1.8)
			for (let j = 0; j < 100; j++) {
				ctx.fillStyle = rgba(rcol(), p.random(20))
				const a1 = a + p.PI * p.random(0.1, 1.7)
				pie(x, y, s, a1, a1 + p.PI * 0.1)
			}
		}
	}

	function* hojas(c: number, maxSize: number): Generator<void> {
		const det1 = p.random(0.02) / unit
		const des1 = p.random(1000)
		const det2 = p.random(0.02) / unit
		const des2 = p.random(1000)
		const det3 = p.random(0.02) / unit
		const des3 = p.random(1000)
		const det4 = p.random(0.02) / unit
		const des4 = p.random(1000)

		for (let i = 0; i < c; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			if (p.noise(des4 + x * det4, des4 + y * det4) < 0.5) continue
			const s = maxSize * p.noise(des2 + x * det2, des2 + y * det2) ** 1.6
			const a = p.noise(des1 + x * det1, des1 + y * det1) * p.TAU * 4
			const col = getColor(
				p.noise(des3 + x * det3, des3 + y * det3) * rgbColors.length * 2,
			)
			hoja(x, y, s, a, col)
			if (i % 20 === 0) yield
		}
	}

	// A leaf in two halves, each made of thin quads between the rim and the midrib
	const hoja = (
		x: number,
		y: number,
		s: number,
		ang: number,
		col: Rgb,
	): void => {
		const w = s * 0.3
		const h = Math.floor(s / unit)
		ctx.save()
		ctx.translate(x, y)
		ctx.rotate(ang)
		ctx.scale(unit, unit)
		const pb = 0.7
		const px = 2.2
		const half = (base: Rgb, sign: number): void => {
			for (let i = 0; i < h; i++) {
				const dx1 = Math.sin((i / h) ** pb * p.PI) * (w / unit) * sign
				const dx2 = Math.sin(((i + 1) / h) ** pb * p.PI) * (w / unit) * sign
				const dy1 = (i / h) ** px * h
				const dy2 = ((i + 1) / h) ** px * h
				const other = rcol()
				ctx.fillStyle = rgba(
					lerp(base, other, p.random(0.4) * p.random(1)),
					255,
				)
				ctx.beginPath()
				ctx.moveTo(dx1, -i)
				ctx.lineTo(dx2, -i - 1)
				ctx.lineTo(0, -dy2)
				ctx.lineTo(0, -dy1)
				ctx.closePath()
				ctx.fill()
			}
		}
		half(col, 1)
		half(lerp(col, [0, 0, 0], 0.2), -1)
		ctx.restore()
	}

	// Filled wedge, like Processing's arc() with a fill
	const pie = (
		x: number,
		y: number,
		s: number,
		a1: number,
		a2: number,
	): void => {
		ctx.beginPath()
		ctx.moveTo(x, y)
		ctx.arc(x, y, s * 0.5, a1, a2)
		ctx.closePath()
		ctx.fill()
	}

	const lerp = (a: Rgb, b: Rgb, t: number): Rgb => {
		return [
			a[0] + (b[0] - a[0]) * t,
			a[1] + (b[1] - a[1]) * t,
			a[2] + (b[2] - a[2]) * t,
		]
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % n
		return lerp(
			rgbColors[Math.floor(v) % n],
			rgbColors[Math.floor(v + 1) % n],
			v % 1,
		)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "flowwers/flowwers_002",
	})
}

new p5(sketch)
