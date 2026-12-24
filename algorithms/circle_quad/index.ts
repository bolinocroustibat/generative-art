import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgba = [number, number, number, number]

// The original fades colors across vertices (OpenGL vertex colors). On the 2D canvas, each
// fading shape becomes a linear or radial gradient.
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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		// The original is a cc x cc grid on a 960 px square: cells keep their size on the short
		// side and the grid extends over the long side
		const span = p.min(p.width, p.height)
		const cc = p.floor(p.random(2, p.random(10, 24)))
		const ss = span / cc
		const cols = p.ceil(p.width / ss - 1e-6)
		const rows = p.ceil(p.height / ss - 1e-6)

		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				let c1 = getColor()
				let c2 = getColor()
				const x1 = i * ss
				const y1 = j * ss
				const x2 = x1 + ss
				const y2 = y1 + ss
				const hor = p.random(1) < 0.5
				// hor: top to bottom, otherwise left to right
				fadeRect(x1, y1, ss, hor, c1, c2)

				c1 = gray(p.random(100), p.random(180))
				c2 = gray(p.random(100), p.random(180))
				fadeRect(x1, y1, ss, hor, c2, c1)

				const alp1 = p.random(80, 140)
				const alp2 = p.random(80, 100)
				const alp3 = p.random(50)
				// mix, unused in the original
				p.random(1)

				arc1(x1, y1, ss, 0, p.HALF_PI, getColor(), alp1, alp2, alp3)
				arc1(x2, y1, ss, p.HALF_PI, p.PI, getColor(), alp1, alp2, alp3)
				arc1(x2, y2, ss, p.PI, p.PI * 1.5, getColor(), alp1, alp2, alp3)
				arc1(x1, y2, ss, p.PI * 1.5, p.TAU, getColor(), alp1, alp2, alp3)
			}
		}

		for (let j = 0; j <= rows + 1; j++) {
			for (let i = 0; i <= cols + 1; i++) {
				const x1 = (i - 1) * ss
				const y1 = (j - 1) * ss
				arc2(x1, y1, 0, ss, rcol(), 250, 0)
				arc2(x1, y1, ss, 0, rcol(), 50, 0)

				const cx = x1 + ss * 0.5
				const cy = y1 + ss * 0.5
				let col = rcol()
				arc2(cx, cy, ss * 2, 0, col, p.random(40) * p.random(1), 0)
				col = rcol()
				arc2(cx, cy, ss, 0, col, p.random(120) * p.random(1), 0)

				arc2(cx, cy, ss * 0.41, 0, rcol(), 50, 0)
				col = rcol()
				arc2(cx, cy, ss * 0.41, 0, col, 0, p.random(200) * p.random(0.5, 1))

				const pc1 = rcol()
				const pc2 = rcol()
				const pa1 = p.random(120)
				const pa2 = p.random(120)
				pyram(x1 - ss * 0.5, y1 - ss * 0.5, ss, ss, pc1, pc2, pa1, pa2)
			}
		}
	}

	// Square whose color fades from c1 to c2, vertically or horizontally
	const fadeRect = (
		x: number,
		y: number,
		s: number,
		vertical: boolean,
		c1: Rgba,
		c2: Rgba,
	): void => {
		const gradient = vertical
			? ctx.createLinearGradient(x, y, x, y + s)
			: ctx.createLinearGradient(x, y, x + s, y)
		gradient.addColorStop(0, css(c1))
		gradient.addColorStop(1, css(c2))
		ctx.fillStyle = gradient
		ctx.fillRect(x, y, s, s)
	}

	// Four triangles from the sides to the center, fading from (c1, alp1) to (c2, alp2)
	const pyram = (
		x: number,
		y: number,
		ww: number,
		hh: number,
		c1: Rgba,
		c2: Rgba,
		alp1: number,
		alp2: number,
	): void => {
		const cx = x + ww * 0.5
		const cy = y + hh * 0.5
		const sides: [number, number, number, number][] = [
			[x, y, x + ww, y],
			[x + ww, y, x + ww, y + hh],
			[x + ww, y + hh, x, y + hh],
			[x, y + hh, x, y],
		]
		for (const [ax, ay, bx, by] of sides) {
			const gradient = ctx.createLinearGradient(
				(ax + bx) * 0.5,
				(ay + by) * 0.5,
				cx,
				cy,
			)
			gradient.addColorStop(0, css(withAlpha(c1, alp1)))
			gradient.addColorStop(1, css(withAlpha(c2, alp2)))
			ctx.fillStyle = gradient
			ctx.beginPath()
			ctx.moveTo(ax, ay)
			ctx.lineTo(bx, by)
			ctx.lineTo(cx, cy)
			ctx.closePath()
			ctx.fill()
		}
	}

	// Quarter disc of diameter s: alpha shd1 at the center, and at the rim an alpha that goes
	// from shd2 at both ends to shd3 in the middle, one wedge per segment like the original
	const arc1 = (
		x: number,
		y: number,
		s: number,
		a1: number,
		a2: number,
		col: Rgba,
		shd1: number,
		shd2: number,
		shd3: number,
	): void => {
		const r = s * 0.5
		const amp = a2 - a1
		const ma = amp / p.TWO_PI
		const cc = Math.max(1, Math.floor(r * p.PI * ma))
		const da = amp / cc
		for (let i = 0; i < cc; i++) {
			const ang = a1 + da * i
			const rim = p.map(Math.abs(Math.sin((i / cc) * p.PI)), 0, 1, shd2, shd3)
			const gradient = ctx.createRadialGradient(x, y, 0, x, y, r)
			gradient.addColorStop(0, css(withAlpha(col, shd1)))
			gradient.addColorStop(1, css(withAlpha(col, rim)))
			ctx.fillStyle = gradient
			ctx.beginPath()
			ctx.moveTo(x, y)
			ctx.lineTo(x + Math.cos(ang) * r, y + Math.sin(ang) * r)
			ctx.lineTo(x + Math.cos(ang + da) * r, y + Math.sin(ang + da) * r)
			ctx.closePath()
			ctx.fill()
		}
	}

	// Full disc or ring between diameters s1 and s2, alpha fading from shd1 to shd2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgba,
		shd1: number,
		shd2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		if (outer <= inner) return
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, css(withAlpha(col, r1 <= r2 ? shd1 : shd2)))
		gradient.addColorStop(1, css(withAlpha(col, r1 <= r2 ? shd2 : shd1)))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, Math.PI * 2)
		if (inner > 0) {
			ctx.moveTo(x + inner, y)
			ctx.arc(x, y, inner, 0, Math.PI * 2, true)
		}
		ctx.fill()
	}

	const css = (col: Rgba): string =>
		`rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},${p.constrain(col[3], 0, 255) / 255})`

	const withAlpha = (col: Rgba, alpha: number): Rgba => [
		col[0],
		col[1],
		col[2],
		alpha,
	]

	const gray = (value: number, alpha: number): Rgba => [
		value,
		value,
		value,
		alpha,
	]

	const toRgba = (color: p5.Color): Rgba => [
		p.red(color),
		p.green(color),
		p.blue(color),
		255,
	]

	const rcol = (): Rgba =>
		toRgba(p.color(colors[p.floor(p.random(colors.length))]))

	const getColor = (): Rgba =>
		toRgba(getInterpolatedColor(p, colors, p.random(colors.length)))

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circle_quad",
	})
}

new p5(sketch)
