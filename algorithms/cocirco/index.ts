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

	// Quad whose alpha fades from the (a, b) edge to the (c, d) edge, like the
	// per-vertex fills of the original.
	const fadeQuad = (
		ax: number,
		ay: number,
		bx: number,
		by: number,
		ox: number,
		oy: number,
		alpha: number,
	): void => {
		const gradient = ctx.createLinearGradient(ax, ay, ax + ox, ay + oy)
		gradient.addColorStop(0, `rgba(0, 0, 0, ${alpha / 255})`)
		gradient.addColorStop(1, "rgba(0, 0, 0, 0)")
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(bx, by)
		ctx.lineTo(ax, ay)
		ctx.lineTo(ax + ox, ay + oy)
		ctx.lineTo(bx + ox, by + oy)
		ctx.closePath()
		ctx.fill()
	}

	const quad = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		x3: number,
		y3: number,
		x4: number,
		y4: number,
	): void => {
		ctx.beginPath()
		ctx.moveTo(x1, y1)
		ctx.lineTo(x2, y2)
		ctx.lineTo(x3, y3)
		ctx.lineTo(x4, y4)
		ctx.closePath()
		ctx.fill()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())
		p.noStroke()

		// The original was 960 x 960: sizes follow the height, the lines cross the whole canvas
		const size = p.height
		const cx = p.width * 0.5
		const cy = p.height * 0.5
		const dd = p.max(p.width, p.height) * 0.72
		for (let i = 0; i < 1000; i++) {
			const a1 = p.random(p.TWO_PI)
			const a2 = p.random(p.TWO_PI)
			const r1 = size * p.random(0.04) * p.random(1)
			const r2 = size * p.random(0.04) * p.random(1)
			const r = p.max(r1, r2)
			const x1 = cx + p.cos(a1) * dd
			const y1 = cy + p.sin(a1) * dd
			const x2 = cx + p.cos(a2) * dd
			const y2 = cy + p.sin(a2) * dd
			const ang = p.atan2(y2 - y1, x2 - x1) + p.HALF_PI
			const nx = p.cos(ang)
			const ny = p.sin(ang)

			fadeQuad(x1, y1, x2, y2, -nx * r * 2, -ny * r * 2, 80)
			fadeQuad(x1, y1, x2, y2, nx * r * 2, ny * r * 2, 80)

			ctx.fillStyle = rgba(rcol(), 255)
			quad(
				x1 - nx * r1,
				y1 - ny * r1,
				x1 + nx * r1,
				y1 + ny * r1,
				x2 + nx * r2,
				y2 + ny * r2,
				x2 - nx * r2,
				y2 - ny * r2,
			)

			const div = p.floor(p.random(32, 120))
			ctx.fillStyle = rgba(rcol(), 255)
			for (let j = 0; j < div; j++) {
				const m1 = j / div
				const m2 = (j + 0.5) / div
				const xx1 = p.lerp(x1, x2, m1)
				const yy1 = p.lerp(y1, y2, m1)
				const xx2 = p.lerp(x1, x2, m2)
				const yy2 = p.lerp(y1, y2, m2)
				const rr1 = p.lerp(r1, r2, m1)
				const rr2 = p.lerp(r1, r2, m2)
				quad(
					xx1 - nx * rr1,
					yy1 - ny * rr1,
					xx1 + nx * rr1,
					yy1 + ny * rr1,
					xx2 + nx * rr2,
					yy2 + ny * rr2,
					xx2 - nx * rr2,
					yy2 - ny * rr2,
				)
			}
		}

		const black = p.color(0)
		for (let i = 0; i < 50; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = size * p.random(0.8) * p.random(1) * p.random(1)

			arc2(x, y, s, s * 1.4, 0, p.TAU, black, 60, 0)

			pie(x, y, s, 0, p.TAU, rcol())

			arc2(x, y, 0, s, 0, p.TAU, rcol(), 0, 20)

			const div = p.floor(p.random(16, 69))
			const da = p.TWO_PI / div
			const amp = p.random(0.4, 0.6)
			const ang = p.random(p.TWO_PI)
			const c1 = rcol()
			const c2 = rcol()
			for (let j = 0; j < div; j++) {
				pie(x, y, s, ang + da * j, ang + da * (j + amp), c1)
				arc2(x, y, 0, s, ang + da * j, ang + da * (j + amp), c2, 0, 20)
			}

			const ss = s * p.random(0.2)

			arc2(x, y, 0, ss * p.random(2, 3), 0, p.TAU, black, 20, 0)
			pie(x, y, ss, 0, p.TAU, rcol())
		}
	}

	// Solid pie (a full disc from 0 to TAU) of diameter s, on the context: the gradients of arc2
	// also go on the context, and p.fill() skips a color equal to its last one, which painted
	// the sectors after the first with arc2's faint gradient
	const pie = (
		x: number,
		y: number,
		s: number,
		a1: number,
		a2: number,
		col: p5.Color,
	): void => {
		ctx.fillStyle = rgba(col, 255)
		ctx.beginPath()
		if (a2 - a1 < p.TAU) ctx.moveTo(x, y)
		ctx.arc(x, y, s / 2, a1, a2)
		ctx.closePath()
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
		if (r1 === r2) return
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
		algorithmName: "cocirco",
	})
}

new p5(sketch)
