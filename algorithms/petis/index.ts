import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960
const STROKES = 600000
const DOTS = 60000
const PER_FRAME = 60000

const hexToRgb = (hex: string): Rgb => {
	const n = Number.parseInt(hex.replace("#", ""), 16)
	return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let done = 0
	let dc = 0
	let ds = 0
	let ds2 = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		palette = (await getColorPalette()).map(hexToRgb)
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): Rgb => {
		const n = palette.length
		const v = Math.abs(value) % n
		const c1 = palette[Math.floor(v % n)]
		const c2 = palette[Math.floor((v + 1) % n)]
		const t = (v % 1) ** 1.6
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const style = (c: Rgb, alpha: number): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.min(alpha, 255) / 255})`

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		dc = p.random(0.003, 0.004) * 0.7
		ds = p.random(0.002, 0.004) * 2
		ds2 = p.random(0.002, 0.004) * 5
		done = 0
		;(p.drawingContext as CanvasRenderingContext2D).canvas.dataset.done =
			"false"
		p.loop()
	}

	// Strokes and dots are added in additive light, a slice per frame
	p.draw = (): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const k = p.max(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * k) / 2, (p.height - SPACE * k) / 2)
		p.scale(k)
		ctx.globalCompositeOperation = "lighter"
		const end = Math.min(done + PER_FRAME, STROKES + DOTS)
		for (let i = done; i < end; i++) {
			const x = p.random(SPACE)
			const y = p.random(SPACE)
			if (i < STROKES) {
				let s =
					p.random(5) *
					p.random(1) *
					(p.random(1, 1.4) + p.noise(x * ds, y * ds) * 4)
				s *= Math.max(p.noise(x * ds2, y * ds2) * 1.1 - 0.1, 0) ** 1.2
				const c = getColor(
					p.noise(x * dc, y * dc) * palette.length * 2 + p.random(1),
				)
				ctx.fillStyle = style(c, p.random(70, 110))
				// Rotated around (x, y), then placed at (x, y) in the rotated frame
				const rot = p.PI * p.random(-0.08, 0.08) * p.random(1)
				const h = s * p.random(6) * p.random(1, p.random(p.random(12)))
				const cos = Math.cos(rot)
				const sin = Math.sin(rot)
				const cx = x + cos * x - sin * y
				const cy = y + sin * x + cos * y
				if (s <= 0) continue
				ctx.beginPath()
				ctx.ellipse(cx, cy, s * 0.2, Math.abs(h) / 2, rot, 0, Math.PI * 2)
				ctx.fill()
			} else {
				let s = p.random(5)
				const n = p.noise(x * ds, y * ds)
				const c = getColor(
					p.noise(x * dc, y * dc, 40) * palette.length * 2 + p.random(1) + 2,
				)
				const alpha = p.random(70, 110) * 3.4
				if (n < 0.4) {
					s *= p.map(n, 0, 0.4, 1, 0) ** 0.4
					ctx.fillStyle = style(c, alpha)
					ctx.beginPath()
					ctx.ellipse(x, y, s / 2, (s * 0.9) / 2, 0, 0, Math.PI * 2)
					ctx.fill()
				}
			}
		}
		ctx.globalCompositeOperation = "source-over"
		p.pop()
		done = end
		if (done >= STROKES + DOTS) {
			p.noLoop()
			ctx.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "petis",
	})
}

new p5(sketch)
