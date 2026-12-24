import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Drawn in a 960 x 960 space, scaled to the canvas
const BASE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let points: { x: number; y: number }[] = []
	let det = 0
	let cursor = 0
	let unitW = 1
	let unitH = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		const canvas = p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		canvas.elt.dataset.done = "false"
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

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const getColor = (value: number): Rgb => {
		const v = Math.abs(value) % colors.length
		const c1 = colors[Math.floor(v) % colors.length]
		const c2 = colors[Math.floor(v + 1) % colors.length]
		const t = (v % 1) ** 0.9
		return [0, 1, 2].map((k) => c1[k] + (c2[k] - c1[k]) * t) as Rgb
	}

	const rgba = (c: Rgb, a: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${a / 255})`

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		;(p.drawingContext.canvas as HTMLCanvasElement).dataset.done = "false"
		unitW = p.width / BASE
		unitH = p.height / BASE
		ctx.globalCompositeOperation = "source-over"
		p.background(0)
		ctx.globalCompositeOperation = "lighter"

		points = []
		const sw = p.random(120)
		const sh = p.random(120)
		for (let i = 0; i < 20; i++) {
			let x = p.random(BASE + sw)
			let y = p.random(BASE + sh)
			x -= x % sw
			y -= y % sh
			const ix = Math.floor(x / sw)
			const iy = Math.floor(y / sh)
			if (iy % 2 === 0) x += sw * 0.5
			if (ix % 2 === 0) y += sh * 0.5
			if (points.every((o) => p.dist(x, y, o.x, o.y) >= 1))
				points.push({ x, y })
		}

		// triangles are filled flat with the mean of their three vertex colors
		ctx.save()
		ctx.scale(unitW, unitH)
		ctx.lineWidth = 1
		ctx.strokeStyle = "rgba(255,255,255,0.04)"
		const tris = points.length >= 3 ? triangulatePoints(points) : []
		for (const tri of tris) {
			const cs = [0, 1, 2].map(() => {
				const c = rcol()
				return [c[0], c[1], c[2], p.random(50)]
			})
			const mean = [0, 1, 2, 3].map((k) => (cs[0][k] + cs[1][k] + cs[2][k]) / 3)
			ctx.fillStyle = rgba([mean[0], mean[1], mean[2]], mean[3])
			ctx.beginPath()
			ctx.moveTo(tri[0].x, tri[0].y)
			ctx.lineTo(tri[1].x, tri[1].y)
			ctx.lineTo(tri[2].x, tri[2].y)
			ctx.closePath()
			ctx.fill()
			ctx.stroke()
		}
		ctx.restore()

		det = p.random(0.1, 0.2) * 0.02
		cursor = 0
		p.loop()
	}

	// one seed point per frame: a falling trail, then a bundle of noise-driven strokes
	p.draw = (): void => {
		if (colors.length === 0 || cursor >= points.length) return
		const pt = points[cursor]
		ctx.save()
		ctx.scale(unitW, unitH)
		let x = pt.x
		let y = pt.y
		const ic = p.random(colors.length)
		const dc = p.random(0.01)
		let ang = p.random(-p.PI, p.PI)
		for (let k = 0; k < 2000; k++) {
			ang = p.lerp(ang, 0, 0.004)
			x += p.cos(ang + p.HALF_PI)
			y += p.sin(ang + p.HALF_PI)
			ctx.fillStyle = rgba(getColor(ic + dc * k), 120)
			ctx.beginPath()
			ctx.ellipse(x, y, 1, 0.5, 0, 0, p.TWO_PI)
			ctx.fill()
		}
		const ss = p.random(80, 400) * p.random(0.4, 1)
		ctx.lineWidth = 1
		const ia = p.noise(pt.x * det, pt.y * det) * p.TWO_PI
		for (let k = 0; k < 2400; k++) {
			x = pt.x
			y = pt.y
			ctx.strokeStyle = rgba(rcol(), 10)
			const off = p.random(p.TWO_PI)
			ctx.beginPath()
			ctx.moveTo(x, y)
			for (let j = 0; j < ss; j++) {
				const a = p.noise(x * det, y * det) * p.TWO_PI - ia + off
				x += Math.cos(a)
				y += Math.sin(a)
				ctx.lineTo(x, y)
			}
			ctx.stroke()
		}
		ctx.restore()
		cursor++
		if (cursor >= points.length) {
			;(p.drawingContext.canvas as HTMLCanvasElement).dataset.done = "true"
			p.noLoop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "globologia",
	})
}

new p5(sketch)
