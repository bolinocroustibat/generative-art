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
		p.background("#EEF5FF")
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Processing sketch was 960 x 960: sizes follow the short side, count follows the area
		const span = p.min(p.width, p.height)
		const unit = span / 960
		const count = p.round((1000 * p.width * p.height) / (span * span))

		for (let i = 0; i < count; i++) {
			const rnd = p.floor(p.random(2))
			if (rnd === 0) {
				const x = p.random(p.width)
				const y = p.random(p.height)
				const ang = p.PI * 0.3
				const r = p.random(span) * p.random(0.1, 1) * p.random(0.8)
				const x1 = x - p.cos(ang) * r
				const y1 = y - p.sin(ang) * r
				const x2 = x + p.cos(ang) * r
				const y2 = y + p.sin(ang) * r
				const s = p.dist(x1, y1, x2, y2) * p.random(0.3)
				baston(x1, y1, x2, y2, s)
			}
			if (rnd === 1) {
				const x = p.random(-100 * unit, p.width + 100 * unit)
				const y = p.random(-100 * unit, p.height + 100 * unit)
				const s = p.random(span) * p.random(0.5) * p.random(0.5, 1)
				circle(x, y, s)
			}
		}
	}

	// Capsule with one end colored c1, the other c2, and a gradient body between them
	const baston = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		s: number,
	): void => {
		const r = s * 0.5
		const c1 = rcol()
		const c2 = rcol()
		const ang = Math.atan2(y2 - y1, x2 - x1)
		const dx = Math.cos(ang + p.HALF_PI) * r
		const dy = Math.sin(ang + p.HALF_PI) * r

		ctx.fillStyle = rgba(c1, 255)
		ctx.beginPath()
		ctx.arc(x1, y1, r, ang + p.HALF_PI, ang + p.PI * 1.5)
		ctx.closePath()
		ctx.fill()

		ctx.fillStyle = rgba(c2, 255)
		ctx.beginPath()
		ctx.arc(x2, y2, r, ang + p.PI * 1.5, ang + p.PI * 2.5)
		ctx.closePath()
		ctx.fill()

		if (x1 === x2 && y1 === y2) return
		const gradient = ctx.createLinearGradient(x1, y1, x2, y2)
		gradient.addColorStop(0, rgba(c1, 255))
		gradient.addColorStop(1, rgba(c2, 255))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(x1 + dx, y1 + dy)
		ctx.lineTo(x1 - dx, y1 - dy)
		ctx.lineTo(x2 - dx, y2 - dy)
		ctx.lineTo(x2 + dx, y2 + dy)
		ctx.closePath()
		ctx.fill()
	}

	// Disc with a soft shadow ring and a color sweep from c1 to c2 around it
	const circle = (x: number, y: number, s: number): void => {
		const r1 = s * 0.5
		const r2 = s * 0.56
		const c1 = rcol()
		const c2 = rcol()
		if (r1 <= 0) return

		const shadow = ctx.createRadialGradient(x, y, r1, x, y, r2)
		shadow.addColorStop(0, "rgba(0,0,0,0.0627)")
		shadow.addColorStop(1, "rgba(0,0,0,0)")
		ctx.fillStyle = shadow
		ctx.beginPath()
		ctx.arc(x, y, r2, 0, p.TAU)
		ctx.arc(x, y, r1, p.TAU, 0, true)
		ctx.fill()

		const sweep = ctx.createConicGradient(0, x, y)
		sweep.addColorStop(0, rgba(c1, 255))
		sweep.addColorStop(1, rgba(c2, 255))
		ctx.fillStyle = sweep
		ctx.beginPath()
		ctx.arc(x, y, r1, 0, p.TAU)
		ctx.fill()
	}

	const rgba = (col: Rgb, alpha: number): string =>
		`rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "balls",
	})
}

new p5(sketch)
