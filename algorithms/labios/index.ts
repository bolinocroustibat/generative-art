import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// Each of the 3 layers draws its discs, then 1000 noise lines over several frames
	const LINES = 1000
	const FRAME_BUDGET = 50
	let layer = 0
	let line = LINES
	let des = 0
	let det = 0
	let unit = 1

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(2, 0.5)
		p.background(rcol())
		// Processing sketch was 960 px wide
		unit = p.width / 960

		p.noStroke()
		for (let i = 0; i < 1000; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(5) * p.random(1) * unit
			p.fill(rcol())
			p.ellipse(x, y, s, s)
		}

		layer = 0
		line = LINES
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			if (line >= LINES) {
				if (layer >= 3) {
					p.noLoop()
					ctx.canvas.dataset.done = "true"
					return
				}
				discs()
				des = p.random(100000)
				det = p.random(0.001, 0.008) / unit
				line = 0
				layer++
			}
			noiseLine(line)
			line++
		}
	}

	const discs = (): void => {
		const black = p.color(0)
		for (let i = 0; i < 5; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.width * p.random(0.1, 0.6) * p.random(1)
			ring(x, y, s, s * 1.6, black, 20, 0)
			const col = rcol()
			p.noStroke()
			p.fill(col)
			p.ellipse(x, y, s, s)
			ring(x, y, s * 0.4, s, black, 0, 30)
			ring(x, y, s * 0.0, s, black, 0, 80)
			ring(x, y, s * 0.8, s, col, 0, 90)
		}
	}

	const noiseLine = (i: number): void => {
		const vel = 2 * unit
		let x = p.width / 2
		let y = p.height / 2
		const ang = p.map(i, 0, LINES, 0, p.TWO_PI)
		ctx.lineWidth = unit
		ctx.strokeStyle = rgba(
			getInterpolatedColor(
				p,
				colors,
				p.map(ang, 0, p.TWO_PI, 0, colors.length * 2),
			),
			255,
		)
		ctx.beginPath()
		ctx.moveTo(x, y)
		for (let j = 0; j < 2000; j++) {
			const a = p.noise(des + x * det, des + y * det) * p.TWO_PI * 10 + ang
			x += Math.cos(a) * vel
			y += Math.sin(a) * vel
			ctx.lineTo(x, y)
		}
		ctx.stroke()
	}

	// Full ring whose alpha fades from the inner to the outer radius
	const ring = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		alpha1: number,
		alpha2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, alpha1))
		gradient.addColorStop(1, rgba(col, alpha2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, 0, p.TWO_PI)
		if (r1 > 0) {
			ctx.moveTo(x + r1, y)
			ctx.arc(x, y, r1, 0, p.TWO_PI, true)
		}
		ctx.fill()
	}

	const rgba = (col: p5.Color, alpha: number): string => {
		const r = p.red(col) | 0
		const g = p.green(col) | 0
		const b = p.blue(col) | 0
		return `rgba(${r},${g},${b},${alpha / 255})`
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "labios",
	})
}

new p5(sketch)
