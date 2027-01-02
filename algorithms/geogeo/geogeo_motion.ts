import p5 from "p5"
import {
	type AtlasSprite,
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	packSprites,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of geogeo: the same quadtree of grid cells with a gradient polygon or a donut in
// each. The polygons sway back and forth in their cells, and the two rings of each donut sway in
// opposite directions, turning their color gradients. At time 0 it is the still's picture; it
// loops.

// Drawn in a 6500 px square space, scaled to cover the canvas
const BASE = 6500
// Color stops used to approximate the ring gradients of cgrad()
const RING_STOPS = 64

type Square = { x: number; y: number; s: number }

// A shape that turns about the center of its cell: a polygon, or one ring of a donut
type Shape = AtlasSprite & {
	// Center, in sketch units
	cx: number
	cy: number
	// Its box on the canvas, in pixels
	ox: number
	oy: number
	// Swing, in radians, and phase
	swing: number
	offset: number
	paint: (ctx: CanvasRenderingContext2D) => void
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let shapes: Shape[] = []
	let pages: HTMLCanvasElement[] = []
	let under: HTMLCanvasElement | null = null
	let over: HTMLCanvasElement | null = null
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const rgba = (hex: string, alpha: number): string => {
		const c = p.color(hex)
		return `rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${alpha / 255})`
	}

	// A copy of the canvas as it is now
	const snapshot = (): HTMLCanvasElement => {
		const source = (p.drawingContext as CanvasRenderingContext2D).canvas
		const copy = document.createElement("canvas")
		copy.width = source.width
		copy.height = source.height
		copy.getContext("2d")?.drawImage(source, 0, 0)
		return copy
	}

	// A shape of radius r (sketch units) centered on (cx, cy), painted later in its atlas box
	const addShape = (
		cx: number,
		cy: number,
		r: number,
		paint: (ctx: CanvasRenderingContext2D) => void,
	): void => {
		const x = cx * unit
		const y = cy * unit
		const rr = r * unit + 2
		const ox = Math.floor(x - rr)
		const oy = Math.floor(y - rr)
		shapes.push({
			cx,
			cy,
			ox,
			oy,
			w: Math.ceil(x + rr) - ox,
			h: Math.ceil(y + rr) - oy,
			page: 0,
			sx: 0,
			sy: 0,
			swing: 0,
			offset: 0,
			paint,
		})
	}

	// The still's random calls, in the same order. What lies under the shapes and what lies over
	// them are drawn on the canvas and copied; the shapes are stored.
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(25)
		shapes = []

		// Work in 6500 px units; the root square covers the canvas
		unit = p.max(p.width, p.height) / BASE
		const W = p.width / unit
		const H = p.height / unit
		// One screen pixel, in sketch units
		const px = 1 / unit
		const ctx = p.drawingContext as CanvasRenderingContext2D

		p.push()
		p.scale(unit)
		p.strokeWeight(px)

		const rects: Square[] = [{ x: (W - BASE) / 2, y: (H - BASE) / 2, s: BASE }]
		const sub = p.floor(p.random(100))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const ms = r.s * 0.5
			if (ms > 5) {
				rects.push({ x: r.x, y: r.y, s: ms })
				rects.push({ x: r.x + ms, y: r.y, s: ms })
				rects.push({ x: r.x + ms, y: r.y + ms, s: ms })
				rects.push({ x: r.x, y: r.y + ms, s: ms })
				rects.splice(ind, 1)
			}
		}

		for (const r of rects) {
			p.noFill()
			p.stroke(255, 10)
			p.rect(r.x, r.y, r.s, r.s)

			// Quad whose color fades from the top edge to the bottom edge
			const gradient = ctx.createLinearGradient(0, r.y, 0, r.y + r.s)
			gradient.addColorStop(0, rgba(rcol(), 10))
			gradient.addColorStop(1, rgba(rcol(), 10))
			ctx.fillStyle = gradient
			ctx.fillRect(r.x, r.y, r.s, r.s)
			p.rect(r.x, r.y, r.s, r.s)

			p.noFill()
			p.stroke(255, 4)
			const div = p.floor(p.random(2, 6)) * 2
			const ss = r.s / div
			for (let yy = 0; yy < div; yy++) {
				for (let xx = 0; xx < div; xx++) {
					p.rect(r.x + xx * ss, r.y + yy * ss, ss, ss)
					if (ss > 8 * px) {
						p.rect(
							r.x + (xx + 0.5) * ss - px,
							r.y + (yy + 0.5) * ss - px,
							2 * px,
							2 * px,
						)
					}
				}
			}
			p.ellipse(r.x + r.s * 0.5, r.y + r.s * 0.5, r.s, r.s)
			p.line(r.x, r.y, r.x + r.s, r.y + r.s)
			p.line(r.x + r.s, r.y, r.x, r.y + r.s)

			const cx = r.x + r.s * 0.5
			const cy = r.y + r.s * 0.5
			const rnd = p.floor(p.random(2))
			if (rnd === 0) {
				const seg = p.floor(p.random(3, 7))
				const a = p.random(p.TWO_PI)
				const c1 = rcol()
				const rims: [string, string][] = []
				for (let j = 0; j < seg; j++) rims.push([rcol(), rcol()])
				const s = r.s * 0.6
				addShape(cx, cy, s * 0.5, (g) => poly(g, cx, cy, s, a, c1, rims, px))
			}
			if (rnd === 1) {
				p.noStroke()
				const c1 = rcol()
				let c2 = rcol()
				const a = p.random(p.TWO_PI)
				while (c1 === c2 && new Set(colors).size > 1) c2 = rcol()
				const s = r.s
				addShape(cx, cy, s * 0.4, (g) =>
					cgrad(g, cx, cy, s * 0.5, s * 0.8, c1, c2, a),
				)
				addShape(cx, cy, s * 0.25, (g) =>
					cgrad(g, cx, cy, s * 0.2, s * 0.5, c1, c2, a + 0.5),
				)
			}
		}
		under = snapshot()

		// Over the shapes: the cells' center lines, then the arcs
		p.clear()
		p.stroke(255, 10)
		for (const r of rects) {
			p.line(r.x + r.s * 0.5, r.y, r.x + r.s * 0.5, r.y + r.s)
			p.line(r.x, r.y + r.s * 0.5, r.x + r.s, r.y + r.s * 0.5)
		}
		p.noFill()
		for (let i = 0; i < 1000; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const s = BASE * p.random(0.01) * p.random(1)
			const a1 = p.random(p.TWO_PI)
			const a2 = a1 + p.random(p.HALF_PI)
			p.stroke(255, p.random(12))
			p.arc(x, y, s, s, a1, a2)
		}
		p.pop()
		over = snapshot()

		// Motion only, after all of the still's random calls. The two rings of a donut, stored one
		// after the other, sway in opposite directions.
		let last: Shape | null = null
		for (const shape of shapes) {
			const ring = last !== null && last.cx === shape.cx && last.cy === shape.cy
			if (ring && last) {
				shape.swing = -last.swing
				shape.offset = last.offset
				last = null
				continue
			}
			const dir = p.random(1) < 0.5 ? -1 : 1
			shape.swing = dir * p.random(0.3, 0.6)
			shape.offset = p.random(p.TWO_PI)
			last = shape
		}

		pages = packSprites(shapes)
		for (const shape of shapes) {
			const g = pages[shape.page].getContext("2d")
			if (!g) continue
			g.setTransform(unit, 0, 0, unit, shape.sx - shape.ox, shape.sy - shape.oy)
			shape.paint(g)
		}
	}

	// Fan of triangles: two rim colors blending into the center color c1.
	// Each triangle is a conic gradient between its rim colors, covered by a linear fade of c1
	// from the center to the rim edge.
	const poly = (
		g: CanvasRenderingContext2D,
		x: number,
		y: number,
		s: number,
		a: number,
		c1: string,
		rims: [string, string][],
		px: number,
	): void => {
		const r = s * 0.5
		const seg = rims.length
		const da = p.TWO_PI / seg
		g.lineWidth = px
		g.strokeStyle = "rgba(255,255,255,0.0157)"
		for (let i = 0; i < seg; i++) {
			const a1 = da * i + a
			const a2 = a1 + da
			const ax = x + p.cos(a1) * r
			const ay = y + p.sin(a1) * r
			const bx = x + p.cos(a2) * r
			const by = y + p.sin(a2) * r

			const rim = g.createConicGradient(a1, x, y)
			rim.addColorStop(0, rims[i][0])
			rim.addColorStop(da / p.TWO_PI, rims[i][1])
			const mx = (ax + bx) * 0.5
			const my = (ay + by) * 0.5
			const center = g.createLinearGradient(x, y, mx, my)
			center.addColorStop(0, rgba(c1, 255))
			center.addColorStop(1, rgba(c1, 0))

			g.beginPath()
			g.moveTo(ax, ay)
			g.lineTo(bx, by)
			g.lineTo(x, y)
			g.closePath()
			g.fillStyle = rim
			g.fill()
			g.fillStyle = center
			g.fill()
			g.stroke()
		}
	}

	// Ring from diameter s1 to s2 whose color swings between c1 and c2 around the circle
	const cgrad = (
		g: CanvasRenderingContext2D,
		x: number,
		y: number,
		s1: number,
		s2: number,
		c1: string,
		c2: string,
		a: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const col1 = p.color(c1)
		const col2 = p.color(c2)
		const gradient = g.createConicGradient(0, x, y)
		for (let i = 0; i <= RING_STOPS; i++) {
			const v = p.cos((p.TAU * i) / RING_STOPS + p.TAU * a) * 0.5 + 0.5
			const c = p.lerpColor(col1, col2, v)
			gradient.addColorStop(
				i / RING_STOPS,
				`rgb(${p.red(c)},${p.green(c)},${p.blue(c)})`,
			)
		}
		g.beginPath()
		g.arc(x, y, r2, 0, p.TWO_PI)
		g.arc(x, y, r1, 0, p.TWO_PI, true)
		g.fillStyle = gradient
		g.fill("evenodd")
	}

	p.draw = (): void => {
		if (!under || !over) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(under, 0, 0)
		for (const s of shapes) {
			const a = s.swing * (Math.sin(phase + s.offset) - Math.sin(s.offset))
			const c = Math.cos(a)
			const sn = Math.sin(a)
			const cx = s.cx * unit
			const cy = s.cy * unit
			ctx.setTransform(c, sn, -sn, c, cx, cy)
			ctx.drawImage(
				pages[s.page],
				s.sx,
				s.sy,
				s.w,
				s.h,
				s.ox - cx,
				s.oy - cy,
				s.w,
				s.h,
			)
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(over, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "geogeo/geogeo_motion",
	})
}

new p5(sketch)
