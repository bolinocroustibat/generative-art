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
		p.background(...rcol())

		const cc = p.floor(p.random(8, p.random(20, 120)))
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)

		p.noStroke()
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cc; i++) {
				p.fill(...rcol())
				p.ellipse(i * ss, j * ss, ss * 0.5, ss * 0.5)
				// The original set a second fill for a commented-out dot; keep the draw
				rcol()
			}
		}

		// Diagonal ribbons along the grid, shaded from one end to the other
		const dd = ss * Math.SQRT2
		const c = p.floor(cc * rows * p.random(0.1, 1))
		for (let i = 0; i < c; i++) {
			const xx = p.floor(p.random(cc)) * ss
			const yy = p.floor(p.random(rows)) * ss
			const hh = p.floor(p.random(2, cc * 0.5)) * ss
			const a1 = p.floor(p.random(4)) * p.HALF_PI
			const a2 = a1 + (p.random(1) < 0.5 ? p.PI * 0.25 : p.PI * -0.25)
			const colorA = rgb(rcol())
			const colorB = rgb(rcol())
			const ox = Math.cos(a2) * dd
			const oy = Math.sin(a2) * dd
			const hx = Math.cos(a1) * hh
			const hy = Math.sin(a1) * hh
			gradientQuad(
				[
					[xx, yy],
					[xx + ox, yy + oy],
					[xx + hx + ox, yy + hy + oy],
					[xx + hx, yy + hy],
				],
				colorA,
				colorB,
			)
		}
	}

	// Fills a quad whose first two vertices take colorA and last two colorB,
	// like Processing's per-vertex fill across two parallel edges
	const gradientQuad = (pts: Point[], colorA: string, colorB: string): void => {
		const [p0, p1, p2, p3] = pts
		const mx = (p0[0] + p1[0]) * 0.5
		const my = (p0[1] + p1[1]) * 0.5
		let dx = p1[0] - p0[0]
		let dy = p1[1] - p0[1]
		const len = Math.hypot(dx, dy) || 1
		dx /= len
		dy /= len
		const vx = (p2[0] + p3[0]) * 0.5 - mx
		const vy = (p2[1] + p3[1]) * 0.5 - my
		const along = vx * dx + vy * dy
		const gradient = ctx.createLinearGradient(
			mx,
			my,
			mx + vx - along * dx,
			my + vy - along * dy,
		)
		gradient.addColorStop(0, colorA)
		gradient.addColorStop(1, colorB)
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(p0[0], p0[1])
		ctx.lineTo(p1[0], p1[1])
		ctx.lineTo(p2[0], p2[1])
		ctx.lineTo(p3[0], p3[1])
		ctx.closePath()
		ctx.fill()
	}

	const rgb = (c: Rgb): string => `rgb(${c[0]},${c[1]},${c[2]})`

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "zzpptt",
	})
}

new p5(sketch)
