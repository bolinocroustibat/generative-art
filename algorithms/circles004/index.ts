import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 3250 x 3250; everything is drawn in those units and scaled to the canvas
const REF = 3250
// The million background dots cover a 3250 x 3250 canvas
const DOTS_PER_PIXEL = 1000000 / (REF * REF)

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 60
const DOT_CHUNK = 20000
const DOT_ALPHA = 80 / 255

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	const rgbCache = new Map<string, Rgb>()
	let unit = 1
	let W = REF
	let H = REF
	let det = 0
	let des = 0
	let depthScale = 1
	let dotColors: Rgb[] = []
	let dotImage: ImageData | null = null
	let dotCount = 0
	let dotIndex = 0
	let circleCount = 0
	let circleIndex = 0
	let strokeColor: string | null = null
	let drawing = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// The dots and circles are drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (!drawing) return
		const start = performance.now()
		p.push()
		p.scale(unit)
		p.strokeWeight(2)
		while (performance.now() - start < FRAME_BUDGET) {
			if (dotIndex < dotCount) {
				drawDots(Math.min(dotCount, dotIndex + DOT_CHUNK))
				continue
			}
			if (circleCount < 0) {
				circleCount = p.floor(p.random(80, p.random(120, 200)) * 0.6)
			}
			if (circleIndex >= circleCount) break
			drawCircle()
			circleIndex++
		}
		p.pop()
		if (circleCount >= 0 && circleIndex >= circleCount) {
			drawing = false
			p.noLoop()
			ctx.canvas.dataset.done = "true"
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(238)

		unit = p.min(p.width, p.height) / REF
		W = p.width / unit
		H = p.height / unit

		det = p.random(0.01)
		des = p.random(1000)

		// Background dots sit at z = -20 under Processing's default perspective camera
		const eyeZ = (H * 0.5) / p.tan(p.PI / 6)
		depthScale = eyeZ / (eyeZ + 20)
		dotColors = colors.map(rgbOf)
		dotImage = null
		dotCount = p.round(DOTS_PER_PIXEL * W * H)
		dotIndex = 0
		circleCount = -1
		circleIndex = 0
		// The first circle is drawn without stroke (noStroke from the dots)
		strokeColor = null
		drawing = true
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// The tiny dots are blended straight into the pixel buffer: a million canvas paths is too slow
	const drawDots = (end: number): void => {
		if (!dotImage) {
			dotImage = ctx.getImageData(0, 0, ctx.canvas.width, ctx.canvas.height)
		}
		const data = dotImage.data
		const pw = dotImage.width
		const ph = dotImage.height
		const toDevice = (ctx.canvas.width / p.width) * unit
		for (; dotIndex < end; dotIndex++) {
			const x = p.random(W)
			const y = p.random(H)
			const s = REF * 0.002 * p.noise(des + x * det, des + y * det)
			const rgb = dotColors[p.floor(p.random(dotColors.length))]
			const cx = (W * 0.5 + (x - W * 0.5) * depthScale) * toDevice
			const cy = (H * 0.5 + (y - H * 0.5) * depthScale) * toDevice
			const r = s * 0.5 * depthScale * toDevice
			const x0 = Math.max(0, Math.floor(cx - r - 0.5))
			const x1 = Math.min(pw - 1, Math.ceil(cx + r + 0.5))
			const y0 = Math.max(0, Math.floor(cy - r - 0.5))
			const y1 = Math.min(ph - 1, Math.ceil(cy + r + 0.5))
			for (let py = y0; py <= y1; py++) {
				for (let px = x0; px <= x1; px++) {
					const dist = Math.hypot(px + 0.5 - cx, py + 0.5 - cy)
					// Coverage of the pixel by the disc, softened like antialiasing
					const coverage = Math.min(1, r + 0.5 - dist, r * 2)
					if (coverage <= 0) continue
					const a = DOT_ALPHA * coverage
					const k = (py * pw + px) * 4
					data[k] += (rgb[0] - data[k]) * a
					data[k + 1] += (rgb[1] - data[k + 1]) * a
					data[k + 2] += (rgb[2] - data[k + 2]) * a
				}
			}
		}
		if (dotIndex >= dotCount) {
			ctx.putImageData(dotImage, 0, 0)
			dotImage = null
		}
	}

	const drawCircle = (): void => {
		const x = p.random(W)
		const y = p.random(H)
		const s = REF * p.random(1) * p.random(1) * p.random(1)

		const s1 = p.random(s * 0.5, s)
		if (strokeColor) p.stroke(strokeColor)
		else p.noStroke()
		p.fill(rcol())
		p.ellipse(x, y, s1, s1)

		p.noStroke()
		arc2(x, y, s1, s1 * 1.2, 0, p.TWO_PI, rcol(), 30, 0)

		const a = p.random(p.TWO_PI)
		for (let i = 0; i < 10; i++) {
			const da = i * 0.026
			arc2(x, y, s1 + 1, s1 * 1.08, a + da, a + 0.02 + da, rcol(), 130, 190)
		}

		const s2 = p.random(s1)
		p.fill(rcol())
		p.ellipse(x, y, s2, s2)

		arc2(x, y, s2, s2 * 1.2, 0, p.TWO_PI, rcol(), 12, 0)

		p.noFill()
		const ccc = p.floor(p.random(2, p.random(2, 60)))
		const a1 = p.random(p.TWO_PI)
		const amp = p.random(p.TWO_PI)
		const da = amp / ccc
		strokeColor = rcol()
		p.stroke(strokeColor)
		for (let i = 0; i < ccc; i++) {
			const ang = a1 + da * i
			const end = ang + da * p.random(1)
			if (s > 0 && end > ang) p.arc(x, y, s, s, ang, end)
		}
	}

	// Ring sector from diameter s1 to s2, fading from alp1 to alp2 (Processing per-vertex alpha)
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		hex: string,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = Math.abs(s1 * 0.5)
		const r2 = Math.abs(s2 * 0.5)
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(hex, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(hex, r1 < r2 ? alp2 : alp1))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, a1, a2)
		ctx.arc(x, y, inner, a2, a1, true)
		ctx.closePath()
		ctx.fill()
		ctx.restore()
	}

	const rgbOf = (hex: string): Rgb => {
		let rgb = rgbCache.get(hex)
		if (!rgb) {
			const c = p.color(hex)
			rgb = [p.red(c), p.green(c), p.blue(c)]
			rgbCache.set(hex, rgb)
		}
		return rgb
	}

	const rgba = (hex: string, alpha: number): string => {
		const rgb = rgbOf(hex)
		return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha / 255})`
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circles004",
	})
}

new p5(sketch)
