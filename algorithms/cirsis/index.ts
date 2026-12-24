import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Disc = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	// Drawn in a space whose shorter side is 960, scaled to the canvas
	let unit = 1
	let vw = 960
	let vh = 960

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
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

	const rgba = (c: Rgb, a: number): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${a / 255})`

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const getColor = (value: number): Rgb => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = colors[Math.floor(v) % n]
		const c2 = colors[Math.floor(v + 1) % n]
		const t = (v % 1) ** 0.2
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const disc = (x: number, y: number, d: number, style: string): void => {
		ctx.fillStyle = style
		ctx.beginPath()
		ctx.arc(x, y, Math.max(0, d * 0.5), 0, Math.PI * 2)
		ctx.fill()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = Math.min(p.width, p.height) / 960
		vw = p.width / unit
		vh = p.height / unit

		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = "rgb(180,180,180)"
		ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
		const density = ctx.canvas.width / p.width
		ctx.setTransform(
			unit * density,
			0,
			0,
			unit * density,
			p.width * 0.5 * density,
			p.height * 0.5 * density,
		)

		const points: Disc[] = []
		for (let i = 0; i < 800; i++) {
			const ss = 16 * ((i % 8) + 1)
			const xx = p.random(ss, vw - ss) - vw * 0.5
			const yy = p.random(ss, vh - ss) - vh * 0.5
			let add = true
			for (const o of points) {
				if (p.dist(xx, yy, o.x, o.y) < (ss + o.s) * 1.1) {
					add = false
					break
				}
			}
			if (add) {
				points.push({ x: xx, y: yy, s: ss })
				circle(xx, yy, ss)
			}
		}

		circle(0, 0, 960 * 0.42)
	}

	// A disc packed with smaller shaded dots, a few of them with a radial line
	const circle = (xx: number, yy: number, radius: number): void => {
		const points: Disc[] = []
		const det = p.random(0.0003)
		const det2 = p.random(0.0008)
		const ic = p.random(colors.length)
		const dc = p.random(100)
		const res = p.floor(Math.PI * radius * radius * 0.1)
		const col = rcol()
		for (let i = 0; i < res; i++) {
			const a = p.random(p.TAU)
			const d = Math.sqrt(p.random(p.random(p.random(0.5, 1)), 1))
			const x = xx + Math.cos(a) * d * radius
			const y = yy + Math.sin(a) * d * radius
			const s =
				p.random(2, 6) *
				radius *
				0.12 *
				(1 - d * 0.999) ** 0.9 *
				p.lerp(0.2, 1, p.noise(x * det2, y * det2) ** 0.8)
			let add = true
			for (const o of points) {
				if (p.dist(x, y, o.x, o.y) < (s + o.s) * 0.56) {
					add = false
					break
				}
			}
			if (add) {
				points.push({ x, y, s })
				const dt = det * s * 0.1
				const dd = s * p.random(0.05)
				disc(x + dd * 0.2, y + dd, s, "rgba(0,0,0,0.157)")
				const c = getColor(
					(ic + p.noise(dc + x * dt, dc + y * dt, dc + s * dt)) *
						colors.length *
						3,
				)
				disc(x, y, s, rgba(c, 240))
			}
		}

		for (const o of points) {
			const dd = o.s * p.random(0.05)
			if (p.random(1) < 0.2) {
				disc(o.x + dd * 0.2, o.y + dd, o.s * 0.2, "rgba(0,0,0,0.314)")
				disc(o.x, o.y, o.s * 0.2, rgba(col, 255))
				const aa = Math.atan2(o.y, o.x)
				ctx.strokeStyle = rgba(col, 140)
				ctx.lineWidth = 1
				ctx.beginPath()
				ctx.moveTo(o.x, o.y)
				ctx.lineTo(o.x + Math.cos(aa) * o.s * 4, o.y + Math.sin(aa) * o.s * 4)
				ctx.stroke()
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cirsis",
	})
}

new p5(sketch)
