import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const COUNT = 40000
// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 60

const sketch = (p: p5): void => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let width = 960
	let height = 960
	let desCol = 0
	let detCol = 0
	let des = 0
	let det = 0
	let cursor = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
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

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % n
		const c1 = rgbColors[Math.floor(v % n)]
		const c2 = rgbColors[Math.floor((v + 1) % n)]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in a 960 x 960 space, scaled to the canvas
		unit = p.min(p.width, p.height) / 960
		width = p.width / unit
		height = p.height / unit

		desCol = p.random(1000)
		detCol = p.random(0.004)
		des = p.random(1000)
		det = p.random(0.001)

		const back = rcol()
		p.background(back[0], back[1], back[2])
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// One flow line following the noise field
	const particle = (): void => {
		let x = width * p.random(-0.55, 0.55)
		let y = height * p.random(-0.55, 0.55)
		const lar = p.random(20, p.random(100, 400)) * p.random(1)
		const str = p.random(0.8, 2)
		ctx.beginPath()
		for (let i = 0; i < lar; i++) {
			const ang = p.noise(des + x * det, des + y * det) * p.TAU * 2
			x += p.cos(ang)
			y += p.sin(ang)
			if (i === 0) ctx.moveTo(x, y)
			else ctx.lineTo(x, y)
		}
		const c = getColor(
			p.noise(desCol + x * detCol, desCol + y * detCol) * 8 + p.random(1),
		)
		ctx.strokeStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`
		ctx.lineWidth = str
		ctx.stroke()
	}

	p.draw = (): void => {
		if (cursor >= COUNT) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		ctx.save()
		ctx.scale(unit, unit)
		ctx.translate(width * 0.5, height * 0.5)
		ctx.lineJoin = "round"
		while (cursor < COUNT && performance.now() - start < FRAME_BUDGET) {
			particle()
			cursor++
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cascada",
	})
}

new p5(sketch)
