import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(...rcol())

		// Unused in the original, kept for the same random sequence
		p.random(60, 220)
		for (let i = 0; i < 100; i++) {
			const col1 = getColor()
			const col2 = getColor()
			const s = p.width / p.floor(p.random(3, 20))
			let x = p.random(p.width + s)
			let y = p.random(p.height + s)
			const amp = p.random(0.2, 0.8)
			x -= x % s
			y -= y % s

			p.noStroke()
			arc2(x, y, 0, s, 0, p.TAU, col2, 100, 0)

			const div = p.floor(p.random(3, 120))
			const sub = p.floor(p.random(2, 20))
			const ss = s / sub
			const a = p.random(p.TWO_PI)
			const da = p.TWO_PI / div
			for (let j = 0; j < div; j++) {
				arc2(x, y, s, s * 2, a + da * j, a + da * (j + 1), rcol(), 100, 0)
				const alp = p.random(100, 200) / sub
				for (let k = 0; k < sub; k++) {
					arc2(
						x,
						y,
						s + ss * k,
						s + ss * (k + 1),
						a + da * j,
						a + da * (j + 1),
						rcol(),
						alp * (sub - k),
						0,
					)
				}
			}

			p.stroke(col1[0], col1[1], col1[2], 250)
			p.noFill()
			p.ellipse(x, y, s, s)
			p.noStroke()
			p.fill(col1[0], col1[1], col1[2], 245)
			p.ellipse(x, y, s * amp, s * amp)
		}
	}

	// Annular sector whose alpha fades from shd1 at the inner radius to shd2 at the outer one
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: Rgb,
		shd1: number,
		shd2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, shd1))
		gradient.addColorStop(1, rgba(col, shd2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, a1, a2)
		if (r1 > 0) ctx.arc(x, y, r1, a2, a1, true)
		else ctx.lineTo(x, y)
		ctx.closePath()
		ctx.fill()
	}

	const rgba = (c: Rgb, alpha: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${p.constrain(alpha, 0, 255) / 255})`

	const getColor = (): Rgb => {
		const c = getInterpolatedColor(p, colors, p.random(colors.length))
		return [p.red(c), p.green(c), p.blue(c)]
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "virus",
	})
}

new p5(sketch)
