import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40
// Accent colors of the glowing dots, fixed in the original
const ACCENTS: Rgb[] = [
	[0xfe, 0xd4, 0x2e],
	[0xff, 0x84, 0xd4],
	[0xff, 0xaf, 0xda],
	[0x51, 0xb9, 0xff],
	[0x2b, 0xff, 0x6a],
]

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
		// A CPU-backed context: millions of small paths raster faster in software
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

		const det1 = p.random(0.02) / unit
		const des1 = p.random(1000)
		const det2 = p.random(0.02) / unit
		const des2 = p.random(1000)

		// 60000 leaves on a 960 x 960 canvas, same density on any aspect ratio
		const count = p.round(
			(60000 * p.width * p.height) / (960 * 960 * unit * unit),
		)
		for (let i = 0; i < count; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = 960 * unit * 0.04 * p.noise(des2 + x * det2, des2 + y * det2)
			const a = p.noise(des1 + x * det1, des1 + y * det1) * p.TAU * 4
			rcol()
			hoja(x, y, s, a)
			if (i % 200 === 0) yield
		}

		for (let i = 0; i < 10; i++) {
			const x = p.width * p.random(0.05, 0.95)
			const y = p.height * p.random(0.05, 0.95)
			const s = 960 * unit * p.random(0.01, 0.04)
			const col = ACCENTS[p.floor(p.random(ACCENTS.length))]
			ctx.fillStyle = rgba(col, 255)
			ctx.beginPath()
			ctx.arc(x, y, s * 0.5, 0, p.TAU)
			ctx.fill()
			arc2(x, y, s, s * 3, col, 50, 0)
		}
	}

	// A leaf in two shaded halves with faint veins. As in the original, the leaf is
	// drawn at (x, y) inside a frame already moved to (x, y) and rotated.
	const hoja = (x: number, y: number, size: number, ang: number): void => {
		const w = size * 0.3
		const n = Math.floor(size / unit)
		ctx.save()
		ctx.translate(x, y)
		ctx.rotate(ang)

		const col1 = rcol()
		const pb = 0.7
		const half = (sign: number): void => {
			ctx.beginPath()
			for (let i = 0; i <= n; i++) {
				const t = i / n
				if (!Number.isFinite(t)) continue
				const dx = Math.sin(t ** pb * p.PI) * w * sign
				ctx.lineTo(x + dx, y - i * unit)
			}
			ctx.closePath()
			ctx.fill()
		}
		ctx.fillStyle = rgba(col1, 255)
		half(1)
		ctx.fillStyle = rgba([col1[0] * 0.8, col1[1] * 0.8, col1[2] * 0.8], 255)
		half(-1)

		const px = 2.2
		ctx.lineWidth = 1
		for (const sign of [1, -1]) {
			for (let i = 0; i <= n; i++) {
				const t = i / n
				const dx = Math.sin(t ** pb * p.PI) * w * sign
				const dy = t ** px * n * unit
				ctx.strokeStyle = rgba(rcol(), p.random(80))
				if (!Number.isFinite(t)) continue
				ctx.beginPath()
				ctx.moveTo(x, y - dy)
				ctx.lineTo(x + dx, y - i * unit)
				ctx.stroke()
			}
		}
		ctx.restore()
	}

	// Ring between diameters s1 and s2, fading from alpha alp1 to alp2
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
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, alp1))
		gradient.addColorStop(1, rgba(col, alp2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, 0, p.TAU)
		ctx.arc(x, y, r1, p.TAU, 0, true)
		ctx.fill()
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "flowwers/flowwers_001",
	})
}

new p5(sketch)
