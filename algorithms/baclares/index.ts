import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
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
		p.background("#DDD3C9")
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Processing sketch was 960 px wide; dots and cells follow the canvas width
		const unit = p.width / 960
		const cc = p.floor(prandom(8, p.random(30)))
		const ss = p.width / cc
		const rows = p.max(1, p.round(p.height / ss))

		p.noStroke()
		p.fill(0, 20)
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cc; i++) {
				p.rect(i * ss - 2 * unit, j * ss - 2 * unit, 3 * unit, 3 * unit)
			}
		}

		for (let i = 0; i < cc; i++) {
			const xx = p.floor(p.random(cc)) * ss
			const yy = p.floor(p.random(rows)) * ss
			arc2(xx, yy, ss * 10, ss * 6, 0, p.TAU, rcol(), 20, 0)
			arc2(xx, yy, ss * 5, ss * 3, 0, p.TAU, rcol(), 40, 0)

			for (let j = 0; j < 3; j++) {
				const a1 = p.random(p.TAU)
				const a2 = a1 + p.random(0.2)
				arc2(xx, yy, ss * 10, 0, a1, a2, rcol(), 240, 80)
				arc2(xx, yy, ss * 10, 0, a1 - 0.1, a2 + 0.1, rcol(), 40, 120)
			}

			// The original keeps a nearly invisible stroke(0, 2) on these discs
			p.stroke(0, 2)
			p.fill(withAlpha(rcol(), 80))
			p.ellipse(xx, yy, ss * 3, ss * 3)
			p.fill(withAlpha(rcol(), 255))
			p.ellipse(xx, yy, ss, ss)
			p.fill(withAlpha(rcol(), 255))
			p.ellipse(xx, yy, ss * 0.5, ss * 0.5)
			p.noStroke()
		}
	}

	// Ring sector whose alpha fades from alp1 at diameter s1 to alp2 at diameter s2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, a1, a2)
		if (inner > 0) ctx.arc(x, y, inner, a2, a1, true)
		else ctx.lineTo(x, y)
		ctx.closePath()
		ctx.fill()
	}

	const rgba = (col: Rgb, alpha: number): string =>
		`rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`

	const withAlpha = (col: Rgb, alpha: number): p5.Color =>
		p.color(col[0], col[1], col[2], alpha)

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	// Processing's random(low, high) returns low when high is not above it
	const prandom = (low: number, high: number): number => {
		return low >= high ? low : p.random(low, high)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "baclares",
	})
}

new p5(sketch)
