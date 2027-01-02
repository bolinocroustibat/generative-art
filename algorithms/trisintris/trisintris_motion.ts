import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of trisintris: the same grid of dials under the same rhombi and thin crosses. The
// hand of each dial follows noise sampled along a small circle, so the dials turn slowly, each at
// its own pace, where the rhombi leave them visible, and each cross on top sways about its center,
// furthest at half the loop. At time 0 it is the still's picture; it loops.

// Radius of the circle the noise is sampled along, in noise units
const NOISE_RADIUS = 0.4

type Rgb = [number, number, number]
type Line = { x1: number; y1: number; x2: number; y2: number }
// A dial's hand: center, noise coordinates, width of the wedge and its color index
// A thin cross: center, half length and angle of its long arm, half length of the short one
type Cross = {
	x: number
	y: number
	h: number
	ang: number
	des: number
	col: number
	// Turn at half the loop, signed
	swing: number
}
type Hand = {
	x: number
	y: number
	nx: number
	ny: number
	span: number
	col: number
}

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	// The dials without their hands, and everything drawn over the hands
	let base: HTMLCanvasElement
	let top: HTMLCanvasElement
	let hands: Hand[] = []
	let handColors: string[] = []
	let radius = 1
	let crosses: Cross[] = []
	let crossColors: string[] = []
	let lineWidth = 1
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const layer = (): [HTMLCanvasElement, CanvasRenderingContext2D] => {
		const canvas = document.createElement("canvas")
		canvas.width = p.width
		canvas.height = p.height
		return [canvas, canvas.getContext("2d") as CanvasRenderingContext2D]
	}

	// The still's random calls, in the same order: the dials' bodies go on one layer, their hands
	// are stored, and their center dots, the rhombi and the lines go on a layer above the hands
	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const [baseCanvas, baseCtx] = layer()
		const [topCanvas, topCtx] = layer()
		base = baseCanvas
		top = topCanvas
		const bg = rcol()
		baseCtx.fillStyle = rgba(bg, 255)
		baseCtx.fillRect(0, 0, p.width, p.height)

		// Drawn 960 px across: pixel constants scale with the canvas
		const sc = p.min(p.width, p.height) / 960

		const ss = p.random(10, p.random(60, 240)) * sc
		const hh = Math.sqrt(ss * ss * 0.75)
		// The original grid is cc x cc on a square canvas: here columns follow the width
		const ccx = p.floor(p.width / hh)
		const ccy = p.floor(p.height / hh)

		baseCtx.translate(p.width * 0.5, p.height * 0.5)
		topCtx.translate(p.width * 0.5, p.height * 0.5)
		radius = ss * 0.5
		hands = []
		handColors = []
		const colorIndex = new Map<string, number>()

		const des = p.random(100000)
		const det = p.random(0.005) / sc
		const amp = p.random(0.4, 0.9)
		for (let j = 0; j < ccy; j++) {
			const dy = (j % 2) * 0.5
			for (let i = 0; i < ccx; i++) {
				const xx = (i - ccx * 0.5 + dy) * ss
				const yy = (j - ccy * 0.5) * hh

				const col = rcol()
				const col2 = differentColor(col)
				ctx = baseCtx
				ellipse(xx, yy, ss, col, 80)
				ellipse(xx, yy, ss * amp, col, 255)
				arc2(xx, yy, ss * amp, ss, col, 50, 0)

				const span = p.PI * p.random(0.05)
				const fill = rgba(col2, 180)
				let index = colorIndex.get(fill)
				if (index === undefined) {
					index = handColors.length
					handColors.push(fill)
					colorIndex.set(fill, index)
				}
				hands.push({
					x: xx + p.width * 0.5,
					y: yy + p.height * 0.5,
					nx: des + xx * det,
					ny: des + yy * det,
					span,
					col: index,
				})

				topCtx.beginPath()
				topCtx.arc(xx, yy, sc, 0, p.TAU)
				topCtx.fillStyle = "#ffffff"
				topCtx.fill()
				topCtx.strokeStyle = "#000000"
				topCtx.lineWidth = 1
				topCtx.stroke()
			}
		}

		ctx = topCtx
		const ccc = p.floor(ccx * ccy * p.random(4) * 0.1)
		const makeLine = (): Line => {
			const x = p.floor(p.random(ccx))
			const y = p.floor(p.random(ccy))
			const dy = (y % 2) * 0.5
			const x1 = (x - ccx * 0.5 + dy) * ss
			const y1 = (y - ccy * 0.5) * hh
			const ang = p.radians(p.floor(p.random(3)) * 120 + 30)
			const ddd = p.floor(p.random(1, Math.floor(ccy / 3))) * 2
			return {
				x1,
				y1,
				x2: x1 + Math.cos(ang) * hh * ddd,
				y2: y1 + Math.sin(ang) * hh * ddd,
			}
		}

		for (let j = 0; j < ccc; j++) {
			const lines: Line[] = [makeLine()]
			const sub = p.floor(p.random(20))
			for (let i = 0; i < sub; i++) {
				lines.push(getLine(lines[lines.length - 1]))
			}

			let acol = rcol()
			for (const l of lines) {
				const col = differentColor(acol)
				drawRhombus(l, col)
				acol = col
				rcol() // the original sets a stroke here for a line it never draws
			}
		}

		lineWidth = sc
		crosses = []
		crossColors = []
		colorIndex.clear()
		for (let j = 0; j < ccc; j++) {
			const l = makeLine()
			const stroke = rgba(rcol(), 120)
			let index = colorIndex.get(stroke)
			if (index === undefined) {
				index = crossColors.length
				crossColors.push(stroke)
				colorIndex.set(stroke, index)
			}
			const { cx, cy, h, ang, des } = geometry(l)
			crosses.push({
				x: cx + p.width * 0.5,
				y: cy + p.height * 0.5,
				h,
				ang,
				des,
				col: index,
				swing: 0,
			})
		}
		// Motion only, after all of the still's random calls
		for (const c of crosses) {
			c.swing = p.random(0.08, 0.2) * (p.random(1) < 0.5 ? -1 : 1)
		}
		ready = true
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

	const getLine = (l: Line): Line => {
		const { cx, cy, ang, des } = geometry(l)
		return {
			x1: cx + Math.cos(ang + p.HALF_PI) * des,
			y1: cy + Math.sin(ang + p.HALF_PI) * des,
			x2: cx + Math.cos(ang - p.HALF_PI) * des,
			y2: cy + Math.sin(ang - p.HALF_PI) * des,
		}
	}

	const drawRhombus = (l: Line, col: Rgb): void => {
		const { cx, cy, h, ang, des } = geometry(l)
		const shw = h * 0.8
		const other = differentColor(col)
		const col2 = lerpRgb(other, col, 0.6)
		const alp = 10

		const ca = Math.cos(ang)
		const sa = Math.sin(ang)
		const ends: [number, number, number][] = [
			[l.x1, l.y1, -1],
			[l.x2, l.y2, 1],
		]
		// Soft shadows fanning out of each side corner toward both ends
		for (const side of [1, -1]) {
			const nx = Math.cos(ang + side * p.HALF_PI)
			const ny = Math.sin(ang + side * p.HALF_PI)
			const sx = cx + nx * des
			const sy = cy + ny * des
			for (const [ex, ey, dir] of ends) {
				gradientQuad(
					[sx, sy],
					[ex, ey],
					[ex + dir * ca * shw, ey + dir * sa * shw],
					[cx + nx * (des + shw), cy + ny * (des + shw)],
					`rgba(0,0,0,${alp / 255})`,
					"rgba(0,0,0,0)",
				)
			}
		}

		// Four triangles shading from the outer edges to the center
		const top: [number, number] = [
			cx + Math.cos(ang - p.HALF_PI) * des,
			cy + Math.sin(ang - p.HALF_PI) * des,
		]
		const bottom: [number, number] = [
			cx + Math.cos(ang + p.HALF_PI) * des,
			cy + Math.sin(ang + p.HALF_PI) * des,
		]
		for (const corner of [top, bottom]) {
			for (const end of [
				[l.x1, l.y1],
				[l.x2, l.y2],
			] as [number, number][]) {
				gradientTriangle(end, corner, [cx, cy], rgba(col, 255), rgba(col2, 255))
			}
		}
	}

	// Triangle with a, b in color c1 and apex c in color c2, linearly interpolated
	const gradientTriangle = (
		a: [number, number],
		b: [number, number],
		c: [number, number],
		c1: string,
		c2: string,
	): void => {
		const ex = b[0] - a[0]
		const ey = b[1] - a[1]
		const len2 = ex * ex + ey * ey
		const t = len2 > 0 ? ((c[0] - a[0]) * ex + (c[1] - a[1]) * ey) / len2 : 0
		const fx = a[0] + ex * t
		const fy = a[1] + ey * t
		const gradient =
			fx === c[0] && fy === c[1]
				? c1
				: (() => {
						const g = ctx.createLinearGradient(fx, fy, c[0], c[1])
						g.addColorStop(0, c1)
						g.addColorStop(1, c2)
						return g
					})()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(a[0], a[1])
		ctx.lineTo(b[0], b[1])
		ctx.lineTo(c[0], c[1])
		ctx.closePath()
		ctx.fill()
	}

	// Quad with a, b in color c1 and c, d in color c2, approximated by a linear gradient
	const gradientQuad = (
		a: [number, number],
		b: [number, number],
		c: [number, number],
		d: [number, number],
		c1: string,
		c2: string,
	): void => {
		const x0 = (a[0] + b[0]) * 0.5
		const y0 = (a[1] + b[1]) * 0.5
		const x1 = (c[0] + d[0]) * 0.5
		const y1 = (c[1] + d[1]) * 0.5
		if (x0 === x1 && y0 === y1) return
		const g = ctx.createLinearGradient(x0, y0, x1, y1)
		g.addColorStop(0, c1)
		g.addColorStop(1, c2)
		ctx.fillStyle = g
		ctx.beginPath()
		ctx.moveTo(a[0], a[1])
		ctx.lineTo(b[0], b[1])
		ctx.lineTo(c[0], c[1])
		ctx.lineTo(d[0], d[1])
		ctx.closePath()
		ctx.fill()
	}

	const ellipse = (
		x: number,
		y: number,
		s: number,
		col: Rgb,
		alpha: number,
	): void => {
		ctx.fillStyle = rgba(col, alpha)
		ctx.beginPath()
		ctx.arc(x, y, Math.abs(s) * 0.5, 0, p.TAU)
		ctx.fill()
	}

	// Ring between diameters s1 (alpha alp1) and s2 (alpha alp2), with a linear fade
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = Math.abs(s1) * 0.5
		const r2 = Math.abs(s2) * 0.5
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, p.TAU)
		if (inner > 0) ctx.arc(x, y, inner, p.TAU, 0, true)
		ctx.fill()
	}

	const lerpRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	// Pick a color unlike `other`; gives up after a while on one-color palettes
	const differentColor = (other: Rgb): Rgb => {
		let col = rcol()
		let tries = 0
		while (
			col[0] === other[0] &&
			col[1] === other[1] &&
			col[2] === other[2] &&
			tries < 100
		) {
			col = rcol()
			tries++
		}
		return col
	}

	p.draw = (): void => {
		if (!ready) return
		const main = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		const du = NOISE_RADIUS * Math.sin(phase)
		const dw = NOISE_RADIUS * (1 - Math.cos(phase))
		main.setTransform(1, 0, 0, 1, 0, 0)
		main.drawImage(base, 0, 0)
		// One path per color: the wedges never overlap
		const paths = handColors.map(() => new Path2D())
		for (const h of hands) {
			const a1 = p.noise(h.nx + du, h.ny, dw) * p.TAU
			const path = paths[h.col]
			path.moveTo(h.x, h.y)
			path.arc(h.x, h.y, radius, a1, a1 + h.span)
			path.closePath()
		}
		paths.forEach((path, i) => {
			main.fillStyle = handColors[i]
			main.fill(path)
		})
		main.drawImage(top, 0, 0)

		const turn = (1 - Math.cos(phase)) / 2
		const lines = crossColors.map(() => new Path2D())
		for (const c of crosses) {
			const a = c.ang + c.swing * turn
			const ux = Math.cos(a)
			const uy = Math.sin(a)
			const line = lines[c.col]
			line.moveTo(c.x - ux * c.h, c.y - uy * c.h)
			line.lineTo(c.x + ux * c.h, c.y + uy * c.h)
			line.moveTo(c.x - uy * c.des, c.y + ux * c.des)
			line.lineTo(c.x + uy * c.des, c.y - ux * c.des)
		}
		main.lineWidth = lineWidth
		lines.forEach((line, i) => {
			main.strokeStyle = crossColors[i]
			main.stroke(line)
		})
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "trisintris_motion",
	})
}

new p5(sketch)
