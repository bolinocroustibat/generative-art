import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Point = [number, number]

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
		const back = rcol()
		p.background(back[0], back[1], back[2])

		const cc = p.floor(prandom(5, p.random(5, 50)))
		const ss = p.width / cc
		// The original grid is square; rows follow the canvas height
		const rows = p.max(1, p.round(p.height / ss))

		p.noFill()
		p.stroke(0, 12)
		p.strokeWeight(1)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cc; i++) {
				p.rect(i * ss, j * ss, ss, ss)
			}
		}

		const ccc = p.floor(prandom(2, cc ** 1.4 * p.random(1)))
		p.noStroke()
		const black: Rgb = [0, 0, 0]
		for (let i = 0; i < ccc; i++) {
			const w = p.floor(prandom(2, prandom(2, cc * 0.5)))
			const h = p.floor(prandom(2, prandom(2, cc * 0.5)))
			const x = p.floor(prandom(0, cc - w + 1))
			const y = p.floor(prandom(0, rows - h + 1))
			const c1 = rcol()
			const c2 = rcol()

			const rnd = p.floor(p.random(3))
			if (rnd === 0) {
				p.fill(0, p.random(30))
				p.rect(x * ss + ss, y * ss + ss, w * ss, h * ss)

				rectSha(x * ss, y * ss, w * ss, h * ss, ss * 2, black, 15, 0)
				rectSha(x * ss, y * ss, w * ss, h * ss, ss * 0.5, black, 20, 0)

				const x0 = x * ss
				const y0 = y * ss
				const vertical = p.random(1) < 0.5
				const gradient = vertical
					? ctx.createLinearGradient(x0, y0, x0, y0 + h * ss)
					: ctx.createLinearGradient(x0, y0, x0 + w * ss, y0)
				gradient.addColorStop(0, rgba(c1, 255))
				gradient.addColorStop(1, rgba(c2, 255))
				ctx.fillStyle = gradient
				ctx.fillRect(x0, y0, w * ss, h * ss)
			}
			if (rnd === 1) {
				let d = p.floor(w * 0.5)
				if (w % 2 === 1) d += 0.5
				const a1 = p.floor(p.random(4)) * p.HALF_PI
				const a2 = a1 + p.floor(p.random(4)) * p.HALF_PI
				arcc((x + d) * ss, (y + d) * ss, w * ss, ss, a1, a2, c1, c2)
			}
			if (rnd === 2) {
				p.random(30) // a fill the original overrides
				const cx = (x + w * 0.5) * ss
				const cy = (y + w * 0.5) * ss
				arc2(cx, cy, w * ss, w * ss + ss + 2, black, p.random(20), 0)
				const col = rcol()
				p.fill(col[0], col[1], col[2])
				p.ellipse(cx, cy, w * ss, w * ss)
			}
		}
	}

	// Ring band from angle a1 to a2 whose color sweeps from c1 to c2
	const arcc = (
		x: number,
		y: number,
		s: number,
		b: number,
		a1: number,
		a2: number,
		c1: Rgb,
		c2: Rgb,
	): void => {
		if (a2 <= a1) return
		const r1 = s * 0.5
		const r2 = Math.max(0, r1 - b)
		const sweep = ctx.createConicGradient(a1, x, y)
		sweep.addColorStop(0, rgba(c1, 255))
		sweep.addColorStop((a2 - a1) / p.TAU, rgba(c2, 255))
		ctx.fillStyle = sweep
		ctx.beginPath()
		ctx.arc(x, y, r1, a1, a2)
		if (r2 > 0) ctx.arc(x, y, r2, a2, a1, true)
		else ctx.lineTo(x, y)
		ctx.closePath()
		ctx.fill()
	}

	// Four trapezoids around a rectangle, fading from alpha a1 at its edge to a2 at distance s
	const rectSha = (
		x: number,
		y: number,
		w: number,
		h: number,
		s: number,
		col: Rgb,
		a1: number,
		a2: number,
	): void => {
		fadeQuad(
			[x, y],
			[x + w, y],
			[x + w + s, y - s],
			[x - s, y - s],
			col,
			a1,
			a2,
		)
		fadeQuad(
			[x + w, y],
			[x + w, y + h],
			[x + w + s, y + h + s],
			[x + w + s, y - s],
			col,
			a1,
			a2,
		)
		fadeQuad(
			[x + w, y + h],
			[x, y + h],
			[x - s, y + h + s],
			[x + w + s, y + h + s],
			col,
			a1,
			a2,
		)
		fadeQuad(
			[x, y + h],
			[x, y],
			[x - s, y - s],
			[x - s, y + h + s],
			col,
			a1,
			a2,
		)
	}

	// Quad whose first two vertices carry alpha a1 and last two alpha a2
	const fadeQuad = (
		a: Point,
		b: Point,
		c: Point,
		d: Point,
		col: Rgb,
		a1: number,
		a2: number,
	): void => {
		const gradient = ctx.createLinearGradient(
			(a[0] + b[0]) * 0.5,
			(a[1] + b[1]) * 0.5,
			(c[0] + d[0]) * 0.5,
			(c[1] + d[1]) * 0.5,
		)
		gradient.addColorStop(0, rgba(col, a1))
		gradient.addColorStop(1, rgba(col, a2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(a[0], a[1])
		ctx.lineTo(b[0], b[1])
		ctx.lineTo(c[0], c[1])
		ctx.lineTo(d[0], d[1])
		ctx.closePath()
		ctx.fill()
	}

	// Ring whose alpha fades from alp1 at diameter s1 to alp2 at diameter s2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		if (outer <= inner) return
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, p.TAU)
		ctx.arc(x, y, inner, p.TAU, 0, true)
		ctx.fill()
	}

	const rgba = (col: Rgb, a: number): string =>
		`rgba(${col[0]},${col[1]},${col[2]},${a / 255})`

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
		algorithmName: "basic",
	})
}

new p5(sketch)
