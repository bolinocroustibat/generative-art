import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Short tilted strokes and faint long verticals over a dark ground, colored by noise,
// then a dusting of small dots. Drawn in a space 960 units tall, scaled to the canvas.

type Rgb = [number, number, number]

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 50

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let pd = 2
	let vw = 960
	const vh = 960
	let strokes = 0
	let dots = 0
	let cursor = 0
	let detDes = 0
	let detAmp = 0
	let detCol = 0
	let detCol2 = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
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
		unit = p.height / vh
		pd = p.pixelDensity()
		vw = p.width / unit
		p.background(10)
		detDes = p.random(0.005, 0.003) * 0.7
		detAmp = p.random(0.005, 0.003) * 0.7
		detCol = p.random(0.0006)
		detCol2 = p.random(0.02)
		const area = (vw * vh) / (960 * 960)
		strokes = p.round(300000 * area)
		dots = p.round(10000 * area)
		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		const total = strokes + dots
		if (cursor >= total) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		ctx.save()
		while (cursor < total && performance.now() - start < FRAME_BUDGET) {
			for (let n = 0; n < 500 && cursor < total; n++, cursor++) {
				if (cursor < strokes) drawStroke()
				else drawDot()
			}
		}
		ctx.restore()
	}

	const rgba = (c: Rgb, alpha: number): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${Math.min(alpha, 255) / 255})`

	const drawStroke = (): void => {
		const x = p.random(vw)
		const y = p.random(vh)
		const w = p.random(20) * p.noise(x * detAmp, y * detAmp) * p.random(1)
		ctx.lineWidth = p.random(1.4)
		const col =
			p.noise(x * detCol, y * detCol) * 14 +
			p.random(1) +
			p.random(1) +
			p.constrain(p.noise(x * detCol2, y * detCol2) * 3.5, 0, 1) * 5
		const rot =
			p.random(p.HALF_PI) * p.random(-1, 1) * p.random(-1, 1) * (w / 20) * 3
		const c = cos(rot)
		const s = sin(rot)
		ctx.setTransform(
			c * unit * pd,
			s * unit * pd,
			-s * unit * pd,
			c * unit * pd,
			x * unit * pd,
			y * unit * pd,
		)
		const dx = p.noise(x * detDes, 100, y * detDes) * 100 - 50
		const dy = p.noise(100, y * detDes, x * detDes) * 100 - 50
		const color = getColor(col)
		ctx.strokeStyle = rgba(color, p.random(260) * p.random(1))
		ctx.beginPath()
		ctx.moveTo(-w * 0.5 + dx, 0)
		ctx.lineTo(w * 0.5 + dy, 0)
		ctx.stroke()
		// The long vertical is drawn in the already translated frame, so it lands at twice (x, y)
		const h = p.random(200) * p.random(1) * p.random(1)
		ctx.strokeStyle = rgba(color, p.random(110) * p.random(1))
		ctx.beginPath()
		ctx.moveTo(x, y + dx)
		ctx.lineTo(x, y + h * 1.5 + dy)
		ctx.stroke()
	}

	// Only dots show in this pass: the strokes would be drawn with no stroke color
	const drawDot = (): void => {
		const x = p.random(vw)
		const y = p.random(vh)
		p.random(200)
		p.random(1)
		const c = rgbColors[p.floor(p.random(rgbColors.length))]
		const s = 3 * p.noise(x * detDes, y * detDes)
		ctx.setTransform(unit * pd, 0, 0, unit * pd, 0, 0)
		ctx.fillStyle = rgba(c, 255)
		ctx.beginPath()
		ctx.arc(x, y, s * 0.5, 0, Math.PI * 2)
		ctx.fill()
	}

	const cos = Math.cos
	const sin = Math.sin

	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const t = (v % 1) ** 0.1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "aca",
	})
}

new p5(sketch)
