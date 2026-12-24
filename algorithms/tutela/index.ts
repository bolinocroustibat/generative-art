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
	}

	// Like the original, the grid is redrawn every frame: the inner squares drift
	// with noise and a new seed comes every two seconds
	p.draw = (): void => {
		if (rgbColors.length === 0) return
		if (p.frameCount % (60 * 2) === 0) seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		const time = p.millis() * 0.001
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#DEE1DA")

		// The Processing sketch was 960 x 960
		const unit = p.min(p.width, p.height) / 960
		const cc = p.floor(p.random(4, 10))
		const dd = p.width / cc
		const rows = p.ceil(p.height / dd)
		const offsetY = (p.height - rows * dd) * 0.5
		p.rectMode(p.CENTER)
		const bb = 2 * unit
		p.noiseDetail(2, 0.5)
		p.stroke(0, 20)
		p.strokeWeight(unit)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cc; i++) {
				p.fill(...rcol())
				const x1 = (i + 0.5) * dd
				const y1 = offsetY + (j + 0.5) * dd
				const s1 = dd - bb
				// Rounded corners were commented out; keep the draws for the same sequence
				p.random(0.5)
				p.random(0.2, 1)
				p.rect(x1, y1, s1, s1)

				const tt = time * p.random(2)
				const s2 = s1 * p.random(0.5)
				const nx = x1 / unit
				const ny = y1 / unit
				const x2 = x1 + (s1 - s2) * (p.noise(nx, ny, tt) - 0.5)
				const y2 = y1 + (s1 - s2) * (p.noise(ny, nx, tt) - 0.5)
				p.fill(...rcol())
				p.rect(x2, y2, s2, s2)

				const h1 = s1 * 0.5
				const h2 = s2 * 0.5
				gradientQuad(
					[
						[x1 - h1, y1 - h1],
						[x1 + h1, y1 - h1],
						[x2 + h2, y2 - h2],
						[x2 - h2, y2 - h2],
					],
					"rgba(0,0,0,0.157)",
					"rgba(0,0,0,0)",
					unit,
				)
				gradientQuad(
					[
						[x1 - h1, y1 + h1],
						[x1 + h1, y1 + h1],
						[x2 + h2, y2 + h2],
						[x2 - h2, y2 + h2],
					],
					"rgba(0,0,0,0.078)",
					"rgba(0,0,0,0.314)",
					unit,
				)
			}
		}
	}

	// Fills a quad whose first two vertices take colorA and last two colorB,
	// like Processing's per-vertex fill across two parallel edges
	const gradientQuad = (
		pts: Point[],
		colorA: string,
		colorB: string,
		lineWidth: number,
	): void => {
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
		ctx.strokeStyle = "rgba(0,0,0,0.078)"
		ctx.lineWidth = lineWidth
		ctx.stroke()
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tutela",
	})
}

new p5(sketch)
