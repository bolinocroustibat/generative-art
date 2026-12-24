import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40
// The Processing original rendered at 3250 px
const ORIGINAL_SIZE = 3250
// The grain shader multiplied shadow alpha by pow(rand, 0.4), 0.71 on average
const GRAIN_MEAN = 1 / 1.4

type Rgb = [number, number, number]
type Point = [number, number]

type Line = { x1: number; y1: number; x2: number; y2: number }

type State = {
	phase: "rhombus" | "lines" | "done"
	count: number
	index: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let ss = 0
	let hh = 0
	let cc = 0
	let unit = 1
	let state: State = { phase: "done", count: 0, index: 0 }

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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const back = colors[rcol()]
		p.background(back[0], back[1], back[2])

		unit = p.min(p.width, p.height) / ORIGINAL_SIZE
		ss = p.random(40, p.random(120)) * unit
		hh = Math.sqrt(ss * ss * 0.75)
		cc = p.floor(p.max(p.width, p.height) / hh)

		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.scale(p.pixelDensity(), p.pixelDensity())
		ctx.translate(p.width * 0.5, p.height * 0.5)

		// Triangular lattice of small dots
		ctx.lineWidth = unit
		ctx.strokeStyle = "rgb(0,0,0)"
		ctx.fillStyle = "rgb(255,255,255)"
		for (let j = 0; j <= cc; j++) {
			for (let i = 0; i <= cc; i++) {
				const [xx, yy] = node(i, j)
				ctx.beginPath()
				ctx.arc(xx, yy, unit, 0, p.TAU)
				ctx.fill()
				ctx.stroke()
			}
		}

		state = {
			phase: "rhombus",
			count: p.floor(cc * cc * p.random(1)),
			index: 0,
		}
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (state.phase === "done") {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.scale(p.pixelDensity(), p.pixelDensity())
		ctx.translate(p.width * 0.5, p.height * 0.5)
		ctx.lineWidth = unit
		const start = performance.now()
		while (state.phase !== "done" && performance.now() - start < FRAME_BUDGET) {
			if (state.index >= state.count) {
				if (state.phase === "rhombus") {
					state = {
						phase: "lines",
						count: p.floor(cc * cc * p.random(10)),
						index: 0,
					}
				} else {
					state = { phase: "done", count: 0, index: 0 }
				}
				continue
			}
			if (state.phase === "rhombus") rhombusChain()
			else lineChain()
			state.index++
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	const node = (i: number, j: number): Point => {
		const dy = (j % 2) * 0.5
		return [(i - cc * 0.5 + dy) * ss, (j - cc * 0.5) * hh]
	}

	// A lattice segment and the chain of segments crossing it
	const chain = (): Line[] => {
		const x = p.floor(p.random(cc))
		const y = p.floor(p.random(cc))
		const [x1, y1] = node(x, y)
		const ang = p.radians(p.floor(p.random(3)) * 120 + 30)
		const ddd = p.floor(p.random(1, Math.floor(cc / 3))) * 2
		const x2 = x1 + p.cos(ang) * hh * ddd
		const y2 = y1 + p.sin(ang) * hh * ddd

		const lines: Line[] = [{ x1, y1, x2, y2 }]
		const sub = p.floor(p.random(8))
		for (let i = 0; i < sub; i++) {
			lines.push(crossing(lines[lines.length - 1]))
		}
		return lines
	}

	const rhombusChain = (): void => {
		const lines = chain()
		let acol = rcol()
		for (const l of lines) {
			let col = rcol()
			for (let t = 0; t < 100 && sameColor(col, acol); t++) col = rcol()
			drawRhombus(l, col)
			acol = col
			drawLine(l, rgba(colors[rcol()], 255))
		}
	}

	const lineChain = (): void => {
		const lines = chain()
		for (const l of lines) {
			const col = colors[rcol()]
			drawLine(l, rgba(col, p.random(180) * p.random(1)))
		}
	}

	const geometry = (
		l: Line,
	): { cx: number; cy: number; h: number; ang: number; des: number } => {
		const cx = (l.x1 + l.x2) * 0.5
		const cy = (l.y1 + l.y2) * 0.5
		const h = p.dist(l.x1, l.y1, l.x2, l.y2) * 0.5
		const ang = Math.atan2(l.y2 - l.y1, l.x2 - l.x1)
		const des = Math.sqrt(h * h * (4 / 3)) * 0.5
		return { cx, cy, h, ang, des }
	}

	const drawLine = (l: Line, style: string): void => {
		const { cx, cy, ang, des } = geometry(l)
		const ux = Math.cos(ang + p.HALF_PI)
		const uy = Math.sin(ang + p.HALF_PI)
		ctx.strokeStyle = style
		ctx.beginPath()
		ctx.moveTo(l.x1, l.y1)
		ctx.lineTo(l.x2, l.y2)
		ctx.moveTo(cx + ux * des, cy + uy * des)
		ctx.lineTo(cx - ux * des, cy - uy * des)
		ctx.stroke()
	}

	const drawRhombus = (l: Line, col1Index: number): void => {
		const { cx, cy, h, ang, des } = geometry(l)
		const shw = h * 0.8
		const col1 = colors[col1Index]
		let col2Index = rcol()
		for (let t = 0; t < 100 && sameColor(col1Index, col2Index); t++) {
			col2Index = rcol()
		}
		const c2 = colors[col2Index]
		const col2: Rgb = [
			p.lerp(c2[0], col1[0], 0.6),
			p.lerp(c2[1], col1[1], 0.6),
			p.lerp(c2[2], col1[2], 0.6),
		]
		const alp1 = p.random(255)
		const alp2 = p.random(255)
		const shadow = `rgba(0,0,0,${(12 * GRAIN_MEAN) / 255})`
		const clear = "rgba(0,0,0,0)"

		const ca = Math.cos(ang)
		const sa = Math.sin(ang)
		const side = (sign: number, d: number): Point => [
			cx + Math.cos(ang + sign * p.HALF_PI) * d,
			cy + Math.sin(ang + sign * p.HALF_PI) * d,
		]
		const p1: Point = [l.x1, l.y1]
		const p2: Point = [l.x2, l.y2]
		const out1: Point = [l.x1 - ca * shw, l.y1 - sa * shw]
		const out2: Point = [l.x2 + ca * shw, l.y2 + sa * shw]

		// Drop shadow around the rhombus, fading outward
		for (const sign of [1, -1]) {
			gradientShape(side(sign, des), p1, out1, side(sign, des + shw), [
				shadow,
				clear,
			])
			gradientShape(side(sign, des), p2, out2, side(sign, des + shw), [
				shadow,
				clear,
			])
		}

		// Four triangles shading from the outline toward the center
		const center: Point = [cx, cy]
		const a = rgba(col1, alp1)
		const b = rgba(col2, alp2)
		gradientShape(p1, side(-1, des), center, center, [a, b])
		gradientShape(p2, side(-1, des), center, center, [a, b])
		gradientShape(side(1, des), p1, center, center, [a, b])
		gradientShape(side(1, des), p2, center, center, [a, b])
	}

	const crossing = (l: Line): Line => {
		const { cx, cy, ang, des } = geometry(l)
		return {
			x1: cx + Math.cos(ang + p.HALF_PI) * des,
			y1: cy + Math.sin(ang + p.HALF_PI) * des,
			x2: cx + Math.cos(ang - p.HALF_PI) * des,
			y2: cy + Math.sin(ang - p.HALF_PI) * des,
		}
	}

	// Polygon a0 a1 b0 b1 with stops[0] along the edge a0-a1 and stops[1] at the b side
	const gradientShape = (
		a0: Point,
		a1: Point,
		b0: Point,
		b1: Point,
		stops: [string, string],
	): void => {
		const mx = (a0[0] + a1[0]) * 0.5
		const my = (a0[1] + a1[1]) * 0.5
		const bx = (b0[0] + b1[0]) * 0.5
		const by = (b0[1] + b1[1]) * 0.5
		let nx = -(a1[1] - a0[1])
		let ny = a1[0] - a0[0]
		const len = Math.hypot(nx, ny)
		let ex = bx
		let ey = by
		if (len > 0) {
			nx /= len
			ny /= len
			const d = (bx - mx) * nx + (by - my) * ny
			ex = mx + nx * d
			ey = my + ny * d
		}
		if (Math.hypot(ex - mx, ey - my) < 1e-6) return
		const gradient = ctx.createLinearGradient(mx, my, ex, ey)
		gradient.addColorStop(0, stops[0])
		gradient.addColorStop(1, stops[1])
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(a0[0], a0[1])
		ctx.lineTo(a1[0], a1[1])
		ctx.lineTo(b0[0], b0[1])
		if (b1 !== b0) ctx.lineTo(b1[0], b1[1])
		ctx.closePath()
		ctx.fill()
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${Math.round(col[0])},${Math.round(col[1])},${Math.round(col[2])},${alpha / 255})`
	}

	const rcol = (): number => {
		return p.floor(p.random(colors.length))
	}

	const sameColor = (i: number, j: number): boolean => {
		const a = colors[i]
		const b = colors[j]
		return a[0] === b[0] && a[1] === b[1] && a[2] === b[2]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "irtri",
	})
}

new p5(sketch)
