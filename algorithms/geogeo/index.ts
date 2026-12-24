import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was a 6500 px square print
const BASE = 6500
// Color stops used to approximate the ring gradients of cgrad()
const RING_STOPS = 64

type Square = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const rgba = (hex: string, alpha: number): string => {
		const c = p.color(hex)
		return `rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${alpha / 255})`
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(25)

		// Work in the original 6500 px units; the root square covers the canvas
		const unit = p.max(p.width, p.height) / BASE
		const W = p.width / unit
		const H = p.height / unit
		// One screen pixel, in sketch units (the original drew 1 px strokes)
		const px = 1 / unit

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

			const rnd = p.floor(p.random(2))
			if (rnd === 0) {
				const seg = p.floor(p.random(3, 7))
				const a = p.random(p.TWO_PI)
				poly(r.x + r.s * 0.5, r.y + r.s * 0.5, r.s * 0.6, seg, a, rcol())
			}
			if (rnd === 1) {
				p.noStroke()
				const c1 = rcol()
				let c2 = rcol()
				const a = p.random(p.TWO_PI)
				while (c1 === c2 && new Set(colors).size > 1) c2 = rcol()
				const cx = r.x + r.s * 0.5
				const cy = r.y + r.s * 0.5
				cgrad(cx, cy, r.s * 0.5, r.s * 0.8, c1, c2, a)
				cgrad(cx, cy, r.s * 0.2, r.s * 0.5, c1, c2, a + 0.5)
			}

			p.stroke(255, 10)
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
	}

	// Fan of triangles: two random rim colors blending into the center color c1.
	// Canvas 2D has no per-vertex colors, so each triangle is a conic gradient between
	// its rim colors, covered by a linear fade of c1 from the center to the rim edge.
	const poly = (
		x: number,
		y: number,
		s: number,
		seg: number,
		a: number,
		c1: string,
	): void => {
		const r = s * 0.5
		const da = p.TWO_PI / seg
		for (let i = 0; i < seg; i++) {
			const a1 = da * i + a
			const a2 = a1 + da
			const ax = x + p.cos(a1) * r
			const ay = y + p.sin(a1) * r
			const bx = x + p.cos(a2) * r
			const by = y + p.sin(a2) * r

			const rim = ctx.createConicGradient(a1, x, y)
			rim.addColorStop(0, rcol())
			rim.addColorStop(da / p.TWO_PI, rcol())
			const mx = (ax + bx) * 0.5
			const my = (ay + by) * 0.5
			const center = ctx.createLinearGradient(x, y, mx, my)
			center.addColorStop(0, rgba(c1, 255))
			center.addColorStop(1, rgba(c1, 0))

			ctx.beginPath()
			ctx.moveTo(ax, ay)
			ctx.lineTo(bx, by)
			ctx.lineTo(x, y)
			ctx.closePath()
			ctx.fillStyle = rim
			ctx.fill()
			ctx.fillStyle = center
			ctx.fill()
			p.noFill()
			p.beginShape()
			p.vertex(ax, ay)
			p.vertex(bx, by)
			p.vertex(x, y)
			p.endShape(p.CLOSE)
		}
	}

	// Ring from diameter s1 to s2 whose color swings between c1 and c2 around the circle
	const cgrad = (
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
		const gradient = ctx.createConicGradient(0, x, y)
		for (let i = 0; i <= RING_STOPS; i++) {
			const v = p.cos((p.TAU * i) / RING_STOPS + p.TAU * a) * 0.5 + 0.5
			const c = p.lerpColor(col1, col2, v)
			gradient.addColorStop(
				i / RING_STOPS,
				`rgb(${p.red(c)},${p.green(c)},${p.blue(c)})`,
			)
		}
		ctx.beginPath()
		ctx.arc(x, y, r2, 0, p.TWO_PI)
		ctx.arc(x, y, r1, 0, p.TWO_PI, true)
		ctx.fillStyle = gradient
		ctx.fill("evenodd")
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "geogeo",
	})
}

new p5(sketch)
