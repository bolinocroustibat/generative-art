import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteToRgb, type Rgb } from "../../helpers/paletteGradient.ts"

// An Apollonian gasket of concentric rings. An outer circle around the canvas holds two
// circles tangent to it and to each other; Descartes' theorem gives the circles tangent to
// those three, and each curvilinear triangle left between three tangent circles is filled
// by reflecting the fourth circle across them, down to a minimum radius. Large circles
// become targets of rings in alternating colors, middle ones rings of dots, small ones
// discs with a dot, on a dark ground.

type Circle = { k: number; x: number; y: number }
type Triple = [Circle, Circle, Circle, Circle]

const css = (c: Rgb, alpha = 1): string =>
	`rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${alpha})`

const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11

// Principal square root of the complex number re + i·im
const complexSqrt = (re: number, im: number): [number, number] => {
	const m = Math.hypot(re, im)
	const a = Math.sqrt((m + re) / 2)
	const b = Math.sqrt(Math.max(0, (m - re) / 2))
	return [a, im < 0 ? -b : b]
}

const MAX_CIRCLES = 80000

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let context: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		context = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const gasket = (
		cx: number,
		cy: number,
		radius: number,
		ratio: number,
		angle: number,
		minRadius: number,
	): Circle[] => {
		const r1 = radius * ratio
		const r2 = radius - r1
		const ux = Math.cos(angle)
		const uy = Math.sin(angle)
		const outer: Circle = { k: -1 / radius, x: cx, y: cy }
		const a: Circle = {
			k: 1 / r1,
			x: cx - (radius - r1) * ux,
			y: cy - (radius - r1) * uy,
		}
		const b: Circle = {
			k: 1 / r2,
			x: cx + (radius - r2) * ux,
			y: cy + (radius - r2) * uy,
		}
		// The two circles tangent to all three: same curvature, mirrored centers
		const k3 =
			outer.k +
			a.k +
			b.k +
			2 * Math.sqrt(Math.max(0, outer.k * a.k + a.k * b.k + b.k * outer.k))
		const mul = (c1: Circle, c2: Circle): [number, number] => {
			const k = c1.k * c2.k
			return [k * (c1.x * c2.x - c1.y * c2.y), k * (c1.x * c2.y + c1.y * c2.x)]
		}
		const p1 = mul(outer, a)
		const p2 = mul(a, b)
		const p3 = mul(b, outer)
		const [sr, si] = complexSqrt(p1[0] + p2[0] + p3[0], p1[1] + p2[1] + p3[1])
		const sx = outer.k * outer.x + a.k * a.x + b.k * b.x
		const sy = outer.k * outer.y + a.k * a.y + b.k * b.y
		const c: Circle = { k: k3, x: (sx + 2 * sr) / k3, y: (sy + 2 * si) / k3 }
		const d: Circle = { k: k3, x: (sx - 2 * sr) / k3, y: (sy - 2 * si) / k3 }

		const circles: Circle[] = [a, b, c, d]
		const queue: Triple[] = [
			[outer, a, c, b],
			[outer, b, c, a],
			[a, b, c, outer],
			[outer, a, d, b],
			[outer, b, d, a],
			[a, b, d, outer],
		]
		const maxK = 1 / minRadius
		while (queue.length > 0 && circles.length < MAX_CIRCLES) {
			const triple = queue.pop()
			if (!triple) break
			const [c1, c2, c3, opposite] = triple
			const k = 2 * (c1.k + c2.k + c3.k) - opposite.k
			if (k > maxK) continue
			const e: Circle = {
				k,
				x:
					(2 * (c1.k * c1.x + c2.k * c2.x + c3.k * c3.x) -
						opposite.k * opposite.x) /
					k,
				y:
					(2 * (c1.k * c1.y + c2.k * c2.y + c3.k * c3.y) -
						opposite.k * opposite.y) /
					k,
			}
			circles.push(e)
			queue.push([c1, c2, e, c3], [c1, c3, e, c2], [c2, c3, e, c1])
		}
		return circles
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.height / 960
		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const darkest = sorted[0]
		const dim = luminance(darkest) > 90 ? 0.75 : 0.35
		const background: Rgb = [
			darkest[0] * (1 - dim),
			darkest[1] * (1 - dim),
			darkest[2] * (1 - dim),
		]
		const pool = sorted.length > 2 ? sorted.slice(1) : sorted

		context.save()
		context.setTransform(1, 0, 0, 1, 0, 0)
		context.fillStyle = css(background)
		context.fillRect(0, 0, context.canvas.width, context.canvas.height)
		context.restore()

		const cx = p.width * (0.5 + p.random(-0.3, 0.3))
		const cy = p.height * (0.5 + p.random(-0.3, 0.3))
		const reach = Math.max(
			Math.hypot(cx, cy),
			Math.hypot(p.width - cx, cy),
			Math.hypot(cx, p.height - cy),
			Math.hypot(p.width - cx, p.height - cy),
		)
		const radius = reach * p.random(1.0, 1.2)
		const circles = gasket(
			cx,
			cy,
			radius,
			p.random(0.28, 0.72),
			p.random(p.TWO_PI),
			2.2 * unit,
		)

		const pick = (avoid?: Rgb): Rgb => {
			let c = p.random(pool)
			for (let t = 0; t < 6 && pool.length > 1 && c === avoid; t++) {
				c = p.random(pool)
			}
			return c
		}
		const disc = (x: number, y: number, r: number, c: Rgb): void => {
			context.fillStyle = css(c)
			context.beginPath()
			context.arc(x, y, r, 0, Math.PI * 2)
			context.fill()
		}

		const rings = (x: number, y: number, r: number): void => {
			const first = pick()
			const second = pick(first)
			const third = p.random(1) < 0.5 ? background : pick(second)
			const cycle = [first, second, third]
			const length = p.random(1) < 0.5 ? 2 : 3
			const base = Math.max(
				1.5 * unit,
				Math.min(r * 0.18, p.random(3, 16) * unit),
			)
			let rr = r
			let i = 0
			while (rr > 0.5 * unit) {
				disc(x, y, rr, cycle[i % length])
				rr -= base * p.random(0.5, 1.6)
				i++
			}
		}

		const dotRings = (x: number, y: number, r: number): void => {
			const ground = p.random(1) < 0.5 ? background : pick()
			disc(x, y, r, ground)
			const c1 = pick(ground)
			const c2 = pick(c1)
			const size = Math.max(
				1.2 * unit,
				Math.min(r * 0.12, p.random(2, 6) * unit),
			)
			let rr = r - size * 1.2
			let ring = 0
			while (rr > size) {
				const count = Math.max(3, Math.floor((Math.PI * 2 * rr) / (size * 2.6)))
				const offset = p.random(p.TWO_PI)
				context.fillStyle = css(ring % 2 === 0 ? c1 : c2)
				context.beginPath()
				for (let j = 0; j < count; j++) {
					const t = offset + (j / count) * Math.PI * 2
					const px = x + Math.cos(t) * rr
					const py = y + Math.sin(t) * rr
					context.moveTo(px + size, py)
					context.arc(px, py, size, 0, Math.PI * 2)
				}
				context.fill()
				rr -= size * 2.8
				ring++
			}
			disc(x, y, Math.max(size, rr + size * 0.4), c1)
		}

		// Large circles: concentric bands of thin rings, beads or radial ticks
		const bands = (x: number, y: number, r: number): void => {
			let rr = r
			let previous: Rgb | undefined
			while (rr > 6 * unit) {
				const width = Math.min(rr, p.random(22, 90) * unit)
				const inner = rr - width
				const kind = p.random(1)
				const c1 = pick(previous)
				const c2 = pick(c1)
				previous = c1
				if (kind < 0.45 || inner <= 0) {
					const step = p.random(3, 10) * unit
					const alternate = p.random(1) < 0.5 ? background : c2
					let ring = rr
					let i = 0
					while (ring > Math.max(inner, 0.5 * unit)) {
						disc(x, y, ring, i % 2 === 0 ? c1 : alternate)
						ring -= step
						i++
					}
				} else if (kind < 0.75) {
					disc(x, y, rr, p.random(1) < 0.6 ? background : c2)
					const size = Math.min(width * 0.3, p.random(2, 7) * unit)
					let ring = rr - size * 1.3
					let row = 0
					while (ring > inner + size) {
						const count = Math.max(
							6,
							Math.floor((Math.PI * 2 * ring) / (size * 2.7)),
						)
						const offset = row * 0.5 * ((Math.PI * 2) / count)
						context.fillStyle = css(row % 2 === 0 ? c1 : pick(c1))
						context.beginPath()
						for (let j = 0; j < count; j++) {
							const t = offset + (j / count) * Math.PI * 2
							const px = x + Math.cos(t) * ring
							const py = y + Math.sin(t) * ring
							context.moveTo(px + size, py)
							context.arc(px, py, size, 0, Math.PI * 2)
						}
						context.fill()
						ring -= size * 2.6
						row++
					}
				} else {
					disc(x, y, rr, c1)
					const count = p.floor(p.random(24, 160))
					const offset = p.random(p.TWO_PI)
					context.strokeStyle = css(p.random(1) < 0.5 ? background : c2)
					context.lineWidth = Math.max(
						1 * unit,
						((Math.PI * 2 * inner) / count) * p.random(0.15, 0.45),
					)
					context.beginPath()
					for (let j = 0; j < count; j++) {
						const t = offset + (j / count) * Math.PI * 2
						const c = Math.cos(t)
						const s = Math.sin(t)
						context.moveTo(
							x + c * (inner + 2 * unit),
							y + s * (inner + 2 * unit),
						)
						context.lineTo(x + c * (rr - 2 * unit), y + s * (rr - 2 * unit))
					}
					context.stroke()
				}
				const gap = p.random(1.5, 5) * unit
				if (inner - gap <= 0) return
				disc(x, y, inner, background)
				rr = inner - gap
			}
			disc(x, y, rr, pick(previous))
		}

		const dotted = (x: number, y: number, r: number): void => {
			const c = pick()
			disc(x, y, r, c)
			disc(
				x,
				y,
				r * p.random(0.2, 0.45),
				p.random(1) < 0.5 ? background : pick(c),
			)
		}

		for (const circle of circles) {
			const r = 1 / circle.k
			if (
				circle.x + r < 0 ||
				circle.x - r > p.width ||
				circle.y + r < 0 ||
				circle.y - r > p.height
			) {
				continue
			}
			const rr = r - Math.max(0.5 * unit, r * 0.035)
			if (rr <= 0) continue
			const u = r / unit
			const roll = p.random(1)
			if (u > 150) {
				if (roll < 0.7) bands(circle.x, circle.y, rr)
				else if (roll < 0.9) rings(circle.x, circle.y, rr)
				else dotRings(circle.x, circle.y, rr)
			} else if (u > 70) {
				if (roll < 0.8) rings(circle.x, circle.y, rr)
				else dotRings(circle.x, circle.y, rr)
			} else if (u > 14) {
				if (roll < 0.45) rings(circle.x, circle.y, rr)
				else if (roll < 0.75) dotRings(circle.x, circle.y, rr)
				else dotted(circle.x, circle.y, rr)
			} else if (u > 4) {
				if (roll < 0.7) dotted(circle.x, circle.y, rr)
				else rings(circle.x, circle.y, rr)
			} else {
				disc(circle.x, circle.y, rr, pick())
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_apollorings",
	})
}

new p5(sketch)
