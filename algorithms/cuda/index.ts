import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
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

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const rgba = (c: p5.Color, alpha: number): string =>
		`rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)
		p.noStroke()

		// Sizes follow the height of the canvas, the circles spread over all of it
		const size = p.height
		for (let i = 0; i < 1000; i++) {
			const xx = p.random(p.width)
			const yy = p.random(p.height)
			const ss = size * p.random(0.6) * p.random(1)

			ctx.fillStyle = rgba(rcol(), p.random(80) * p.random(1))
			circle(xx, yy, ss * 0.5)
			const s2 = ss * p.random(0.1, 0.5)
			ctx.fillStyle = rgba(rcol(), p.random(180) * p.random(1))
			circle(xx, yy, s2 * 0.5)
			arc2(xx, yy, 0, ss, 0, p.TAU, rcol(), p.random(100), 0)
			arc2(xx, yy, 0, ss, 0, p.TAU, rcol(), p.random(80), 0)
			arc2(xx, yy, 0, ss * 1.2, 0, p.TAU, rcol(), p.random(40), 0)

			for (let j = 0; j < 3; j++) {
				const a1 = p.random(p.TAU)
				const a2 = a1 + p.random(p.HALF_PI) * p.random(1)
				arc2(xx, yy, 0, ss * 1.4, a1, a2, rcol(), p.random(80), 0)
				arc2(
					xx,
					yy,
					ss * p.random(0.1, 0.8),
					ss * 1.4,
					a1,
					a2,
					rcol(),
					p.random(80),
					0,
				)
				arc2(
					xx,
					yy,
					ss * p.random(0.1, 0.8),
					ss * 1.4,
					a1,
					a2,
					rcol(),
					p.random(80),
					0,
				)
			}
		}
	}

	const circle = (x: number, y: number, r: number): void => {
		ctx.beginPath()
		ctx.arc(x, y, r, 0, p.TAU)
		ctx.fill()
	}

	// Ring sector whose alpha goes from alpha1 at diameter s1 to alpha2 at diameter s2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: p5.Color,
		alpha1: number,
		alpha2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r1 === r2 || a1 === a2) return
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, alpha1))
		gradient.addColorStop(1, rgba(col, alpha2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, a1, a2)
		if (r1 > 0) ctx.arc(x, y, r1, a2, a1, true)
		else if (a2 - a1 < p.TAU) ctx.lineTo(x, y)
		ctx.closePath()
		ctx.fill()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cuda",
	})
}

new p5(sketch)
