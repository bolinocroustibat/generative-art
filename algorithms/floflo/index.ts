import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Time spent drawing flowers per frame, in milliseconds
const FRAME_BUDGET = 40

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let size = 1
	let det = 0
	let des = 0
	let smallCount = 0
	let bigCount = -1
	let cursor = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// A CPU-backed context: thousands of many-sided paths raster faster in software
		const element = document.createElement("canvas")
		element.getContext("2d", { willReadFrequently: true })
		p.createCanvas(dimensions.width, dimensions.height, p.P2D, element)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.fillStyle = rgba(rgbColors[rcol()], 255)
		ctx.fillRect(0, 0, p.width, p.height)

		// The Processing sketch was 960 x 960
		size = p.min(p.width, p.height)
		det = (p.random(0.01) * 960) / size
		des = p.random(100000)
		smallCount = p.floor(p.random(300, 1000))
		bigCount = -1
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Flowers are drawn over several frames; the random state carries over
	p.draw = (): void => {
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			if (cursor < smallCount) {
				const mm = p.map(cursor, 0, smallCount, 0.1, 0.0)
				const x = p.random(p.width)
				const y = p.random(p.height)
				const noi = p.noise(des + x * det, des + y * det)
				const r = size * (mm + 0.001 + noi * 0.05)
				const ma = p.random(0.2, 0.9)
				flo(x, y, r, ma)
				cursor++
				continue
			}
			if (bigCount < 0) bigCount = p.floor(p.random(1, p.random(1, 4)))
			const i = cursor - smallCount
			if (i >= bigCount) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
				return
			}
			const ma = p.random(0.8, 0.9)
			const x = p.width * p.random(0.2, 0.8)
			const y = p.height * p.random(0.2, 0.8)
			flo(x, y, size * p.random(0.4, 1.0) * p.map(i, 0, bigCount, 0.2, 1), ma)
			cursor++
		}
	}

	// Nested noisy discs, each a fan of randomly colored wedges with a soft shadow around it
	const flo = (x: number, y: number, rad: number, ma: number): void => {
		let r = rad
		while (r > 2) {
			const an = p.random(p.TWO_PI)
			const dis = p.random(0.5, 0.8)
			const cx = p.cos(an) * r * dis
			const cy = p.sin(an) * r * dis

			const sub = p.floor(p.random(80, 260))
			const da = p.TWO_PI / sub
			const ang = p.random(p.TWO_PI)
			// Unused palette walk of the original, kept for the random sequence
			p.random(rgbColors.length)
			p.floor(p.random(2, p.random(2, 40)))
			const det = p.random(2)
			const des = p.random(100000)

			const ox = x + p.map(r, 0, rad, 0, cx)
			const oy = y + p.map(r, 0, rad, 0, cy)

			const xs: number[] = []
			const ys: number[] = []
			for (let i = 0; i <= sub; i++) {
				const a = ang + i * da
				const n = p.noise(des + p.cos(a) * det, des + p.sin(a) * det)
				const ri = p.map(n, 0, 1, r, r * ma * ma)
				xs.push(p.cos(a) * ri)
				ys.push(p.sin(a) * ri)
			}
			const wedgeColors: number[] = []
			for (let i = 0; i < sub; i++) {
				rcol()
				wedgeColors.push(rcol())
			}

			// Shadow from the outline (alpha 50) to 1.2 times it (alpha 0), in thin steps
			const steps = p.constrain(p.ceil(r * 0.1), 1, 32)
			for (let k = 0; k < steps; k++) {
				const s1 = 1 + (0.2 * k) / steps
				const s2 = 1 + (0.2 * (k + 1)) / steps
				ctx.fillStyle = rgba([0, 0, 0], 50 * (1 - (k + 0.5) / steps))
				ctx.beginPath()
				ctx.moveTo(ox + xs[0] * s2, oy + ys[0] * s2)
				for (let i = 1; i < sub; i++)
					ctx.lineTo(ox + xs[i] * s2, oy + ys[i] * s2)
				ctx.closePath()
				ctx.moveTo(ox + xs[0] * s1, oy + ys[0] * s1)
				for (let i = sub - 1; i > 0; i--)
					ctx.lineTo(ox + xs[i] * s1, oy + ys[i] * s1)
				ctx.closePath()
				ctx.fill()
			}

			// Wedges grouped by color, slightly grown to hide seams
			for (let c = 0; c < rgbColors.length; c++) {
				ctx.fillStyle = rgba(rgbColors[c], 255)
				ctx.beginPath()
				let any = false
				for (let i = 0; i < sub; i++) {
					if (wedgeColors[i] !== c) continue
					any = true
					const grow = 1 + 0.4 / r
					ctx.moveTo(ox, oy)
					ctx.lineTo(ox + xs[i] * grow, oy + ys[i] * grow)
					ctx.lineTo(ox + xs[i + 1] * grow, oy + ys[i + 1] * grow)
					ctx.closePath()
				}
				if (any) ctx.fill()
			}
			r *= ma
		}
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): number => {
		return p.floor(p.random(rgbColors.length))
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "floflo",
	})
}

new p5(sketch)
