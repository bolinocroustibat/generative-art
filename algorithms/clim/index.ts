import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Grass colors, fixed; the flowers use the active palette
const GRASS = ["#979C30", "#578574", "#458787", "#4D6626", "#9F860B"]
const STROKES = 40000
// Time spent drawing strokes per frame, in milliseconds
const FRAME_BUDGET = 30

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let grass: Rgb[] = []
	let flowerColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	// Drawn in a space 960 units tall, scaled to the canvas
	let unit = 1
	let w = 960
	let h = 960
	let cursor = 0
	let detCol = 0
	let detCol2 = 0
	let flowers: [number, number][] = []

	const toRgb = (hex: string): Rgb => {
		const c = p.color(hex)
		return [p.red(c), p.green(c), p.blue(c)]
	}

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		grass = GRASS.map(toRgb)
		flowerColors = colors.map(toRgb)
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (pal: Rgb[], value: number, alpha: number): string => {
		const n = pal.length
		const v = Math.abs(value) % n
		const c1 = pal[Math.floor(v) % n]
		const c2 = pal[Math.floor(v + 1) % n]
		const t = (v % 1) ** 0.6
		const r = c1[0] + (c2[0] - c1[0]) * t
		const g = c1[1] + (c2[1] - c1[1]) * t
		const b = c1[2] + (c2[2] - c1[2]) * t
		return `rgba(${r | 0},${g | 0},${b | 0},${Math.min(alpha, 255) / 255})`
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.height / 960
		w = p.width / unit
		h = 960
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		p.background("#414127")
		detCol = p.random(0.7, 1) * 0.0008
		detCol2 = p.random(0.7, 1) * 0.001
		flowers = []
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	const stroke = (i: number): void => {
		let yy = h * p.random(1.2) * p.random(0.6, 1)
		const val = yy / h
		let xx = w * p.random(-0.1, 1.1)
		if (p.random(1) < 0.1) yy = p.lerp(yy, h * 0.5, p.random(0.4))
		if (p.random(1) < 0.1) xx = p.lerp(xx, w * 0.5, p.random(0.4))
		ctx.lineWidth = p.map(yy, 0, h, 0.8, 1.6) * p.random(3) * unit
		const ic =
			p.noise(xx * detCol * (1 - val) * 50, yy * detCol) * grass.length +
			p.random(0.2)
		let des = (0.7 + val * 0.8) * 1.4 * 5
		let det = p.random(0.7, 1) * p.lerp(0.0015, 0.005, val) * 1.4 * 20
		const seg = 12
		let px = 0
		let py = 0
		for (let j = 0; j < seg; j++) {
			const v2 = j / seg
			const color = getColor(grass, ic + j * 0.1 + p.random(2), 140 * v2)
			if (j > 0) {
				ctx.strokeStyle = color
				ctx.beginPath()
				ctx.moveTo(px * unit, py * unit)
				ctx.lineTo(xx * unit, yy * unit)
				ctx.stroke()
			}
			px = xx
			py = yy
			const ang = p.PI + p.noise(xx * det, yy * det, i * 0.0000001) * p.PI
			xx += Math.cos(ang) * des
			yy += Math.sin(ang) * des
			des *= 0.999
			det *= 1.001
		}
		if (p.random(1) < 0.08) flowers.push([xx, yy])
	}

	const drawFlowers = (): void => {
		for (const [fx, fy] of flowers) {
			const val = fy / h
			const ss = Math.abs(p.lerp(p.random(3), p.random(20), val))
			const ic = Math.trunc(
				p.random(fx * detCol2, fy * detCol2) * flowerColors.length * 3,
			)
			for (let j = 0; j < 120; j++) {
				const ang = p.random(p.TWO_PI)
				let s = ss * p.random(0.5) * 5
				const dis = Math.sqrt(p.random(1)) * s * p.random(0.5)
				s *= p.random(1)
				ctx.fillStyle = getColor(
					flowerColors,
					ic + p.random(2.6) * p.random(1),
					p.random(100, 300) * 0.4,
				)
				ctx.beginPath()
				ctx.arc(
					(fx + Math.cos(ang) * dis) * unit,
					(fy + Math.sin(ang) * dis) * unit,
					(s / 2) * unit,
					0,
					Math.PI * 2,
				)
				ctx.fill()
			}
		}
	}

	// Strokes are drawn over several frames, then the flowers on top
	p.draw = (): void => {
		if (ctx.canvas.dataset.done === "true") return
		ctx.lineCap = "butt"
		const start = performance.now()
		while (cursor < STROKES && performance.now() - start < FRAME_BUDGET) {
			stroke(cursor)
			cursor++
		}
		if (cursor >= STROKES) {
			drawFlowers()
			p.noLoop()
			ctx.canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "clim",
	})
}

new p5(sketch)
