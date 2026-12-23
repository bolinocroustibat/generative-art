import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 px square
const BASE = 960

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let buffer: HTMLCanvasElement

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		// CPU-backed buffer: a hundred thousand tiny ellipses rasterize faster there
		buffer = document.createElement("canvas")
		const context = buffer.getContext("2d", { willReadFrequently: true })
		if (!context) throw new Error("No 2D context")
		ctx = context
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	// Same as getInterpolatedColor, as a CSS string for the 2D context
	const getColor = (): string => {
		const n = rgbColors.length
		const v = p.random(n) % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const t = v % 1
		const r = c1[0] + (c2[0] - c1[0]) * t
		const g = c1[1] + (c2[1] - c1[1]) * t
		const b = c1[2] + (c2[2] - c1[2]) * t
		return `rgb(${r},${g},${b})`
	}

	const ellipse = (x: number, y: number, w: number, h: number): void => {
		ctx.beginPath()
		ctx.ellipse(x, y, Math.abs(w) / 2, Math.abs(h) / 2, 0, 0, Math.PI * 2)
		ctx.fill()
	}

	const polygon = (points: number[]): void => {
		ctx.beginPath()
		ctx.moveTo(points[0], points[1])
		for (let i = 2; i < points.length; i += 2) {
			ctx.lineTo(points[i], points[i + 1])
		}
		ctx.closePath()
		ctx.fill()
	}

	// Drawing state shared by generate and paint
	let W = BASE
	let H = BASE
	let unit = 1
	let des = 0
	let det = 0
	let des2 = 0
	let det2 = 0
	let cc = 0

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const density = p.pixelDensity()
		buffer.width = p.width * density
		buffer.height = p.height * density
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = rcol().toString()
		ctx.fillRect(0, 0, buffer.width, buffer.height)

		unit = p.min(p.width, p.height) / BASE
		ctx.scale(unit * density, unit * density)
		W = p.width / unit
		H = p.height / unit

		des = p.random(100000)
		det = p.random(0.0012, 0.004)
		des2 = p.random(100000)
		det2 = p.random(0.005, 0.002)
		// The original sets a fill here that is never used
		rcol()
		p.noiseDetail(2)
		cc = p.round((200000 * W) / BASE)
		paint()
		const main = p.drawingContext as CanvasRenderingContext2D
		main.save()
		main.setTransform(1, 0, 0, 1, 0, 0)
		main.drawImage(buffer, 0, 0)
		main.restore()
	}

	// Rows of dots from top to bottom: pastel blobs, a few posts and little houses.
	const paint = (): void => {
		const shadow = "rgba(0,0,0,0.1176)"
		for (let i = 0; i < cc; i++) {
			{
				const x = p.random(W)
				const y = p.map(i, 0, cc, 0, H)
				const amp = p.map(y, 0, H, 0.6, 1.4)
				const a = 0.5
				const n = p.noise(des + x * det, des + y * det * 6)
				const n2 = p.noise(des2 + x * det2, des2 + y * det2 * 6)
				if (n < a) {
					const sa = p.pow(p.map(n, 0, a, 1, 0), 4)
					const s = 30 * sa * p.random(0.5, 2) * amp
					ctx.fillStyle = getColor()
					ellipse(x, y, s, s)
					if (p.random(1) < 0.03 && s > 2) {
						const h = 80 * n2
						const w = h * p.random(0.02, 0.2)
						ctx.fillStyle = shadow
						ellipse(x, y, w, h * 0.2)
						ctx.fillStyle = getColor()
						ctx.fillRect(x - w * 0.5, y - h, w, h)
					}
				}
				if (n > a * 0.5 && p.random(1) < 0.0008) {
					const s = p.random(2, 8) * p.random(1)
					if (p.random(1) < 0.5) {
						ctx.fillStyle = shadow
						ellipse(x, y, s * 2, s * 0.6)
						ctx.fillStyle = getColor()
						polygon([x - s, y, x + s, y, x, y - s * 1.8])
					} else {
						ctx.fillStyle = shadow
						ellipse(x, y, s, s * 0.3)
						ctx.fillStyle = getColor()
						polygon([x - s, y - s, x, y, x + s, y - s, x, y - s * 2])
					}
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pastisales",
	})
}

new p5(sketch)
