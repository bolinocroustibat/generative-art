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
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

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

	// Time spent drawing rings per frame, in milliseconds
	const FRAME_BUDGET = 40

	type Params = {
		ss: number
		sub: number
		div: number
		da: number
		pwr: number
		d1: number
		d2: number
		shw1: number
		shw2: number
	}
	let params: Params | null = null
	let ring = 1

	const generate = (): void => {
		p.background(250)
		p.noiseSeed(seed)
		p.randomSeed(seed)

		const span = p.min(p.width, p.height)
		const ss = span * p.random(0.38, 0.42) * 2
		const sub = p.floor(p.random(8, p.random(8, 700)))
		const div = p.floor(p.random(4, 80)) * 4
		const da = p.TWO_PI / div
		const pwr = p.random(0.8, p.random(1, 20))
		const d1 = p.random(12) * p.random(1) * p.random(1)
		const d2 = p.random(20) * p.random(1) * p.random(1)
		const shw1 = p.random(8) * p.random(1)
		const shw2 = p.random(80) * p.random(1)
		params = { ss, sub, div, da, pwr, d1, d2, shw1, shw2 }
		ring = 1
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Rings are drawn from the center outward over several frames
	p.draw = (): void => {
		if (!params) return
		if (ring > params.sub) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (ring <= params.sub && performance.now() - start < FRAME_BUDGET) {
			drawRing(params, ring)
			ring++
		}
	}

	const drawRing = (params: Params, j: number): void => {
		const { ss, sub, div, da, pwr, d1, d2, shw1, shw2 } = params
		const cx = p.width / 2
		const cy = p.height / 2
		const at = (ang: number, r: number): Point => [
			cx + Math.cos(ang) * r,
			cy + Math.sin(ang) * r,
		]

		ctx.lineJoin = "round"
		for (let i = 0; i < div; i++) {
			const a1 = da * i
			const a2 = da * (i + 1)

			const p1 = 0.5 + p.noise(p.cos(a1) * d2, p.sin(a1) * d2) * pwr
			const p2 = 0.5 + p.noise(p.cos(a2) * d2, p.sin(a2) * d2) * pwr
			const s1 = (j / sub) ** p1 * ss
			const s2 = ((j - 1) / sub) ** p1 * ss
			const s3 = ((j - 1) / sub) ** p2 * ss
			const s4 = (j / sub) ** p2 * ss

			const t = sub > 1 ? (j - 1) / (sub - 1) : 0
			const col =
				t ** (0.5 + p.noise(p.cos(a1) * d1, p.sin(a2) * d1, j * d1)) * 4
			const c = interpolated(colors.length * col)

			const v1 = at(a1, s1)
			const v2 = at(a1, s2)
			const v3 = at(a2, s3)
			const v4 = at(a2, s4)

			// The thin stroke hides the seams between neighbouring cells
			const style = `rgb(${c[0]},${c[1]},${c[2]})`
			ctx.fillStyle = style
			ctx.strokeStyle = style
			ctx.lineWidth = 0.5
			polygon([v1, v2, v3, v4])
			ctx.fill()
			ctx.stroke()

			// Shadow across the angle, then across the radius
			shadeQuad(v1, v2, v3, v4, shw1)
			shadeQuad(v2, v3, v4, v1, shw2)
		}
	}

	// Quad whose first two vertices have black at alpha, fading to clear on the last two
	const shadeQuad = (
		a0: Point,
		a1: Point,
		b0: Point,
		b1: Point,
		alpha: number,
	): void => {
		if (alpha <= 0) return
		const mx = (a0[0] + a1[0]) * 0.5
		const my = (a0[1] + a1[1]) * 0.5
		const bx = (b0[0] + b1[0]) * 0.5
		const by = (b0[1] + b1[1]) * 0.5
		let nx = -(a1[1] - a0[1])
		let ny = a1[0] - a0[0]
		const len = Math.hypot(nx, ny)
		if (len > 0) {
			nx /= len
			ny /= len
		}
		const d = (bx - mx) * nx + (by - my) * ny
		const ex = len > 0 && Math.abs(d) > 1e-6 ? mx + nx * d : bx
		const ey = len > 0 && Math.abs(d) > 1e-6 ? my + ny * d : by
		if (Math.hypot(ex - mx, ey - my) < 1e-6) return
		const gradient = ctx.createLinearGradient(mx, my, ex, ey)
		gradient.addColorStop(0, `rgba(0,0,0,${alpha / 255})`)
		gradient.addColorStop(1, "rgba(0,0,0,0)")
		ctx.fillStyle = gradient
		polygon([a0, a1, b0, b1])
		ctx.fill()
	}

	const polygon = (points: Point[]): void => {
		ctx.beginPath()
		ctx.moveTo(points[0][0], points[0][1])
		for (let i = 1; i < points.length; i++) {
			ctx.lineTo(points[i][0], points[i][1])
		}
		ctx.closePath()
	}

	const interpolated = (v: number): Rgb => {
		const value = Math.abs(v) % colors.length
		const c1 = colors[Math.floor(value) % colors.length]
		const c2 = colors[Math.floor(value + 1) % colors.length]
		const t = value % 1
		return [
			Math.round(c1[0] + (c2[0] - c1[0]) * t),
			Math.round(c1[1] + (c2[1] - c1[1]) * t),
			Math.round(c1[2] + (c2[2] - c1[2]) * t),
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "inthewordl",
	})
}

new p5(sketch)
