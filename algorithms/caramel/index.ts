import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Circle = { x: number; y: number; z: number }
type Point = [number, number]

// Buckets of circles by the squares their reach overlaps, for overlap tests
class Grid {
	size: number
	buckets = new Map<number, Circle[]>()

	constructor(size: number) {
		this.size = size
	}

	key(i: number, j: number): number {
		return (i + 32768) * 65536 + (j + 32768)
	}

	add(c: Circle, reach: number): void {
		const i0 = Math.floor((c.x - reach) / this.size)
		const i1 = Math.floor((c.x + reach) / this.size)
		const j0 = Math.floor((c.y - reach) / this.size)
		const j1 = Math.floor((c.y + reach) / this.size)
		for (let i = i0; i <= i1; i++) {
			for (let j = j0; j <= j1; j++) {
				const k = this.key(i, j)
				const bucket = this.buckets.get(k)
				if (bucket) bucket.push(c)
				else this.buckets.set(k, [c])
			}
		}
	}

	// True when a circle of size s at (x, y) gets closer than (s + z) * factor to a stored one
	hits(x: number, y: number, s: number, factor: number): boolean {
		const reach = s * factor
		const i0 = Math.floor((x - reach) / this.size)
		const i1 = Math.floor((x + reach) / this.size)
		const j0 = Math.floor((y - reach) / this.size)
		const j1 = Math.floor((y + reach) / this.size)
		for (let i = i0; i <= i1; i++) {
			for (let j = j0; j <= j1; j++) {
				const bucket = this.buckets.get(this.key(i, j))
				if (!bucket) continue
				for (const c of bucket) {
					const limit = (s + c.z) * factor
					const dx = x - c.x
					const dy = y - c.y
					if (dx * dx + dy * dy < limit * limit) return true
				}
			}
		}
		return false
	}
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getRandomColor(p, colors))

		// The Processing sketch was 960 x 960
		const span = p.min(p.width, p.height)
		const ang = p.random(p.PI * 0.2, p.PI * 0.8)
		const points: Circle[] = []
		const grid = new Grid(span / 40)

		p.noStroke()
		// Same number of tries per area as the 960 x 960 original
		const cc = p.floor(
			(p.random(p.random(200000)) * p.width * p.height) / (span * span),
		)
		for (let i = 0; i < cc; i++) {
			const xx = p.random(p.width)
			const yy = p.random(p.height)
			const ss = span * p.random(0.3)

			if (grid.hits(xx, yy, ss, 0.6)) continue
			const point = { x: xx, y: yy, z: ss }
			points.push(point)
			grid.add(point, ss * 0.6)

			const dx = p.cos(ang + p.HALF_PI) * ss * 0.5
			const dy = p.sin(ang + p.HALF_PI) * ss * 0.5
			const sx = p.cos(ang) * ss * 3
			const sy = p.sin(ang) * ss * 3

			const black = p.color(0)
			ring(xx, yy, ss, ss * 1.06, black, 10, 0)
			ring(xx, yy, ss, ss * 1.4, black, 20, 0)

			// Cast shadows, a short dark one and a long faint one
			fadeQuad(
				[
					[xx - dx, yy - dy],
					[xx + dx, yy + dy],
					[xx + dx + sx * 0.3, yy + dy + sy * 0.3],
					[xx - dx + sx * 0.3, yy - dy + sy * 0.3],
				],
				black,
				20,
				0,
			)
			fadeQuad(
				[
					[xx - dx, yy - dy],
					[xx + dx, yy + dy],
					[xx + dx + sx, yy + dy + sy],
					[xx - dx + sx, yy - dy + sy],
				],
				black,
				10,
				0,
			)
		}

		for (const pt of points) {
			p.fill(getRandomColor(p, colors))
			p.ellipse(pt.x, pt.y, pt.z, pt.z)
			ring(pt.x, pt.y, pt.z, pt.z * 0.7, getRandomColor(p, colors), 6, 0)
			ring(pt.x, pt.y, pt.z, pt.z * 3, getRandomColor(p, colors), 5, 0)
			ring(pt.x, pt.y, pt.z, pt.z * 1.4, getRandomColor(p, colors), 5, 0)
		}
	}

	const rgba = (col: p5.Color, alpha: number): string => {
		return `rgba(${p.red(col)},${p.green(col)},${p.blue(col)},${alpha / 255})`
	}

	// Annulus whose alpha goes from alp1 at diameter s1 to alp2 at diameter s2
	const ring = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r1 === r2) return
		const inner = p.min(r1, r2)
		const outer = p.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(col, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(col, r1 < r2 ? alp2 : alp1))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, Math.PI * 2)
		if (inner > 0) ctx.arc(x, y, inner, 0, Math.PI * 2, true)
		ctx.fill()
		ctx.restore()
	}

	// Quad whose alpha goes from `alpha1` on edge ab to `alpha2` on edge cd
	const fadeQuad = (
		[a, b, c, d]: [Point, Point, Point, Point],
		col: p5.Color,
		alpha1: number,
		alpha2: number,
	): void => {
		const gradient = ctx.createLinearGradient(
			(a[0] + b[0]) * 0.5,
			(a[1] + b[1]) * 0.5,
			(c[0] + d[0]) * 0.5,
			(c[1] + d[1]) * 0.5,
		)
		gradient.addColorStop(0, rgba(col, alpha1))
		gradient.addColorStop(1, rgba(col, alpha2))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(a[0], a[1])
		ctx.lineTo(b[0], b[1])
		ctx.lineTo(c[0], c[1])
		ctx.lineTo(d[0], d[1])
		ctx.closePath()
		ctx.fill()
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "caramel",
	})
}

new p5(sketch)
