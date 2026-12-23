import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Point = { x: number; y: number }
type Square = { x: number; y: number; z: number }

const BLACK: Rgb = [0, 0, 0]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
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

		// The Processing sketch was a 960 x 960 square: keep a square grid that covers the canvas
		const size = p.max(p.width, p.height)
		const unit = size / 960
		const ox = (p.width - size) * 0.5
		const oy = (p.height - size) * 0.5

		ctx.fillStyle = rgba(rcol(), 255)
		ctx.fillRect(0, 0, p.width, p.height)

		const quads: Square[] = [{ x: ox, y: oy, z: size }]
		for (let i = 0; i < 20; i++) {
			const ind = p.floor(p.random(quads.length))
			const q = quads[ind]
			const div = p.floor(p.random(1, 4)) * 2 + 1
			const ss = q.z / div
			for (let y = 0; y < div; y++) {
				for (let x = 0; x < div; x++) {
					quads.push({ x: q.x + x * ss, y: q.y + y * ss, z: ss })
				}
			}
			quads.splice(ind, 1)
		}

		for (const q of quads) {
			const x = q.x + q.z * 0.5
			const y = q.y + q.z * 0.5
			const ss = p.random(0.2, 0.8) * q.z
			ctx.fillStyle = rgba(rcol(), 255)
			ctx.beginPath()
			ctx.roundRect(q.x + 1, q.y + 1, q.z - 2, q.z - 2, 2)
			ctx.fill()

			if (p.random(1) < 0.4) {
				ctx.fillStyle = rgba(rcol(), 255)
				fillPolygon([
					{ x: q.x + 1, y: q.y + q.z * 0.5 },
					{ x: q.x + q.z * 0.5, y: q.y + 1 },
					{ x: q.x + q.z - 1, y: q.y + q.z * 0.5 },
					{ x: q.x + q.z * 0.5, y: q.y + q.z - 1 },
				])
			}

			arc2(x, y, ss, ss * 1.2, BLACK, 20, 0)
			arc2(x, y, ss, ss * 1.4, BLACK, 10, 0)
			ctx.fillStyle = rgba(rcol(), 255)
			ellipse(x, y, ss)
			const s2 = ss * p.random(0.5)
			const s3 = s2 * p.random(0.4, 0.9)
			const dd = p.random(ss - s2) * p.random(0.48)
			const a = p.random(p.TWO_PI)
			ctx.fillStyle = rgba(rcol(), 255)
			ellipse(x + p.cos(a) * dd, y + p.sin(a) * dd, s2)
			ctx.fillStyle = rgba(rcol(), 255)
			ellipse(x + p.cos(a) * dd, y + p.sin(a) * dd, s3)

			const col = rcol()
			arc2(x, y, ss, 0, col, 60, 0)
			arc2(x, y, ss, ss * 0.4, col, 60, 0)
		}

		// Packed circles that become noisy blobs
		const circles: Square[] = []
		const cc = 10000
		const margin = 200 * unit
		for (let i = 0; i < cc; i++) {
			const x = p.random(-margin, p.width + margin)
			const y = p.random(-margin, p.height + margin)
			const s = size * p.random(p.map(i, 0, cc, 0.8, 0.1))
			let add = true
			for (const c of circles) {
				if (p.dist(x, y, c.x, c.y) < (s + c.z) * 0.5) {
					add = false
					break
				}
			}
			if (add) circles.push({ x, y, z: s })
		}

		const det = p.random(0.01) / unit
		const des = p.random(10000)
		const amp = size * 0.02
		p.noiseDetail(1, 0.5)
		const offset = (x: number, y: number): Point => {
			const ang = p.noise(des + x * det, des + y * det) * p.TWO_PI * 2
			return { x: x + p.cos(ang) * amp, y: y + p.sin(ang) * amp }
		}
		for (const c of circles) {
			if (p.random(1) < 0.4) continue
			rcol()
			const r = c.z * 0.5
			const res = p.floor(r * p.PI)
			if (res < 3) continue
			const da = p.TWO_PI / res
			const v1: Point[] = []
			const v2: Point[] = []
			for (let j = 0; j < res; j++) {
				v1.push(offset(c.x + p.cos(da * j) * r, c.y + p.sin(da * j) * r))
				v2.push(
					offset(c.x + p.cos(da * j) * r * 1.2, c.y + p.sin(da * j) * r * 1.2),
				)
			}
			const center = offset(c.x, c.y)
			const col = rcol()
			const clear = rgba(col, 0)
			const solid = rgba(col, 255)
			const shadowClear = rgba(BLACK, 0)
			const shadow = rgba(BLACK, 30)
			for (let j = 0; j < v1.length; j++) {
				const b1 = v1[j]
				const b2 = v1[(j + 1) % v1.length]
				gradientFill([center, b1, b2], [0, 1, 1], clear, solid, 0.3)
				const s1 = v2[j]
				const s2 = v2[(j + 1) % v1.length]
				gradientFill([s1, s2, b2, b1], [0, 0, 1, 1], shadowClear, shadow, 0)
			}
		}
	}

	const fillPolygon = (points: Point[]): void => {
		ctx.beginPath()
		ctx.moveTo(points[0].x, points[0].y)
		for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y)
		ctx.closePath()
		ctx.fill()
	}

	const ellipse = (x: number, y: number, d: number): void => {
		ctx.beginPath()
		ctx.arc(x, y, Math.abs(d) * 0.5, 0, p.TWO_PI)
		ctx.fill()
	}

	// Polygon whose color goes from colA (t = 0) to colB (t = 1); t is affine, set by the first three points
	const gradientFill = (
		points: Point[],
		ts: number[],
		colA: string,
		colB: string,
		grow: number,
	): void => {
		const [a, b, c] = points
		const det = (b.x - a.x) * (c.y - a.y) - (c.x - a.x) * (b.y - a.y)
		if (Math.abs(det) < 1e-9) return
		const gx =
			((ts[1] - ts[0]) * (c.y - a.y) - (ts[2] - ts[0]) * (b.y - a.y)) / det
		const gy =
			((b.x - a.x) * (ts[2] - ts[0]) - (c.x - a.x) * (ts[1] - ts[0])) / det
		const g2 = gx * gx + gy * gy
		if (g2 < 1e-12) {
			ctx.fillStyle = ts[0] > 0.5 ? colB : colA
		} else {
			const x0 = a.x - (ts[0] * gx) / g2
			const y0 = a.y - (ts[0] * gy) / g2
			const gradient = ctx.createLinearGradient(
				x0,
				y0,
				x0 + gx / g2,
				y0 + gy / g2,
			)
			gradient.addColorStop(0, colA)
			gradient.addColorStop(1, colB)
			ctx.fillStyle = gradient
		}
		let shape = points
		if (grow > 0) {
			let cx = 0
			let cy = 0
			for (const pt of points) {
				cx += pt.x / points.length
				cy += pt.y / points.length
			}
			shape = points.map((pt): Point => {
				const d = Math.hypot(pt.x - cx, pt.y - cy) || 1
				return {
					x: pt.x + ((pt.x - cx) / d) * grow,
					y: pt.y + ((pt.y - cy) / d) * grow,
				}
			})
		}
		fillPolygon(shape)
	}

	// Ring between diameters s1 and s2, fading from alpha alp1 (at s1) to alp2 (at s2)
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
		ctx.arc(x, y, outer, 0, p.TWO_PI)
		if (inner > 0) ctx.arc(x, y, inner, p.TWO_PI, 0, true)
		ctx.fill()
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "eyesgrid",
	})
}

new p5(sketch)
