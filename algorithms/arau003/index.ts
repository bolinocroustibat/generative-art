import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Number of small dark specks in the background
const SPECKLES = 12000
// Number of plants, drawn back to front
const PLANTS = 260
const STEPS = SPECKLES + PLANTS
// Time spent drawing plants per frame, in milliseconds
const FRAME_BUDGET = 50

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let cursor = STEPS
	// Drawn in a 960 px wide space, scaled to the canvas
	let unit = 1
	let spaceWidth = 960
	let spaceHeight = 960
	let desCol = 0
	let detCol = 0
	let strokeOn = true

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const map = (v: number, a: number, b: number, c: number, d: number): number =>
		c + ((v - a) / (b - a)) * (d - c)

	const getColor = (value: number): Rgb => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = colors[Math.floor(v) % n]
		const c2 = colors[Math.floor(v + 1) % n]
		const t = (v % 1) ** 1.2
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const rgba = (c: Rgb, alpha = 255): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${Math.min(alpha, 255) / 255})`

	const ellipse = (x: number, y: number, w: number, h: number): void => {
		ctx.beginPath()
		ctx.ellipse(x, y, Math.abs(w) * 0.5, Math.abs(h) * 0.5, 0, 0, p.TWO_PI)
		ctx.fill()
		if (strokeOn) ctx.stroke()
	}

	// Catmull-Rom segment from (x2, y2) to (x3, y3), drawn as the equivalent Bezier
	const curve = (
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
		ctx.moveTo(x2, y2)
		ctx.bezierCurveTo(
			x2 + (x3 - x1) / 6,
			y2 + (y3 - y1) / 6,
			x3 - (x4 - x2) / 6,
			y3 - (y4 - y2) / 6,
			x3,
			y3,
		)
		ctx.stroke()
	}

	// A plant: a translucent stem of ellipses with a few curved leaves ending in glowing dots
	const ara = (x: number, y: number, s: number, ic: number): void => {
		const dc = p.random(0.008, 0.01)
		ctx.lineWidth = s * 0.001 + 0.7

		const pwrTron = 1.1
		let mov = 0
		for (let i = 0; i < s; i++) {
			let v = map(i, 0, s, 0.5, 0)
			const yy = y + map(i, 0, s, 0, -s)
			v = v ** pwrTron
			ctx.fillStyle = rgba(getColor(ic + dc * v + p.random(0.1)), 120)
			ellipse(x + mov, yy, s * 0.04 * (v + 0.1), s * 0.03 * (v + 0.1))
			mov *= 0.9
			mov += p.random(-1, 1) * p.random(0.35) * p.random(0.5, 1)
		}

		const den = 0.3
		for (let i = 0; i < s * den; i++) {
			const v = p.random(1) * p.random(0.6, 1)
			const pwrAmp = 1.6
			let curAmp = v + Math.abs(v - 0.5) * 0.04
			curAmp = ((1 - curAmp) ** 0.45) ** pwrAmp
			const amp = Math.cos(map(curAmp, 0, 1, p.HALF_PI, p.PI * 1.5))

			const des = amp * s * p.random(0.4, 0.42)
			const angV = v ** 3 * 1.2 - 0.8 + p.random(0.05)
			const dx = Math.cos(angV) * des
			const dy = Math.sin(angV) * des

			let ang = p.HALF_PI * p.random(1) * p.random(0.8, 1)
			if (p.random(1) < 0.5) ang = map(ang, 0, p.HALF_PI, p.PI, p.HALF_PI)

			const xx = x + Math.cos(ang) * s * 0.01 * v ** pwrTron
			const yy = y - s * (1 - v) + Math.sin(ang) * s * 0.01
			const x2 = xx - dx * Math.cos(ang)
			const dd = -s * 0.2 * map(v ** 0.6, 0, 1, -1, 1) * p.random(0.5, 1)
			const y2 = yy - dy * Math.sin(ang) * 0.2 - dd * 0.2

			ctx.strokeStyle = rgba(
				getColor(ic + dc + p.random(1) * p.random(1)),
				p.random(26, 30) * 12,
			)
			curve(xx, yy - dd, xx, yy, x2, y2, x2, y2 - dd)

			ctx.globalCompositeOperation = "lighter"
			const ss = 0.8 + s * 0.002
			ctx.fillStyle = rgba(
				getColor(ic + dc * i + p.random(1)),
				p.random(200, 250),
			)
			ellipse(x2, y2, ss, ss)
			ctx.globalCompositeOperation = "source-over"
		}
	}

	// A small dark speck at a random angle
	const speckle = (): void => {
		const x = p.random(spaceWidth)
		const y = p.random(1) * spaceHeight
		const s = spaceWidth * p.random(0.01, 0.04) * 0.08
		const c = getColor(p.random(colors.length))
		const t = 1 - p.random(0.8)
		ctx.fillStyle = rgba([c[0] * t, c[1] * t, c[2] * t])
		ctx.save()
		ctx.translate(x, y)
		ctx.rotate(p.random(p.TWO_PI))
		ellipse(0, 0, s * 0.4, s)
		ctx.restore()
	}

	const plant = (i: number): void => {
		const v = map(i, 0, PLANTS, 0, 1)
		const x = spaceWidth * p.random(-0.1, 1.1)
		const y = spaceHeight * map(v, 0, 1, 0.04, 1.1)
		const s = spaceWidth * map(v, 0, 1, 0.81, 1) * 0.16 * p.random(0.6, 1)
		const ic =
			p.noise(desCol + x * detCol, desCol + y * detCol) * colors.length * 2 +
			p.random(0.1)
		ctx.save()
		ctx.translate(x, y)
		ctx.rotate(p.random(-0.1, 0.1) * p.random(1))
		ctx.fillStyle = rgba(colors[p.floor(p.random(colors.length))])
		ellipse(0, 0, s * 0.2, s * 0.04)
		ara(0, 0, s * 0.9, ic)
		ctx.restore()
	}

	p.draw = (): void => {
		if (cursor >= STEPS) return
		ctx.save()
		ctx.scale(unit, unit)
		const start = performance.now()
		while (cursor < STEPS && performance.now() - start < FRAME_BUDGET) {
			const end = Math.min(cursor + 1000, SPECKLES)
			if (cursor < end) {
				for (; cursor < end; cursor++) speckle()
			} else {
				plant(cursor - SPECKLES)
				cursor++
			}
		}
		ctx.restore()
		if (cursor >= STEPS) {
			ctx.canvas.dataset.done = "true"
			p.noLoop()
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.width / 960
		spaceWidth = 960
		spaceHeight = p.height / unit

		p.background(10)
		desCol = p.random(1000)
		detCol = p.random(0.008, 0.01) * 0.3

		strokeOn = false
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "arau003",
	})
}

new p5(sketch)
