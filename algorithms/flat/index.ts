import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Point = { x: number; y: number }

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
		ctx.clearRect(0, 0, p.width, p.height)

		// Background shaded from one color at the top to another at the bottom
		const top = rcol()
		const bottom = rcol()
		const back = ctx.createLinearGradient(0, 0, 0, p.height)
		back.addColorStop(0, rgba(top, 255))
		back.addColorStop(1, rgba(bottom, 255))
		ctx.fillStyle = back
		ctx.fillRect(0, 0, p.width, p.height)

		const cc = p.floor(p.random(4, p.random(40)))

		let px1 = p.random(1, 4)
		if (p.random(1) < 0.5) px1 = p.random(0.25, 1)
		let px2 = p.random(1, 4)
		if (p.random(1) < 0.5) px2 = p.random(0.25, 1)
		let py1 = p.random(1, 4)
		if (p.random(1) < 0.5) py1 = p.random(0.25, 1)
		let py2 = p.random(1, 4)
		if (p.random(1) < 0.5) py2 = p.random(0.25, 1)

		// The Processing sketch was 960 x 960
		const unit = p.min(p.width, p.height) / 960
		const det = p.random(0.01) / unit
		const des = p.random(1000)
		const off = 10 * unit

		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				const vx1 = p.map(i, 0, cc, 0, 1)
				const vx2 = p.map(i + 1, 0, cc, 0, 1)
				const vy1 = p.map(j, 0, cc, 0, 1)
				const vy2 = p.map(j + 1, 0, cc, 0, 1)

				const x1 = vx1 ** p.map(j, 0, cc, px1, px2) * p.width
				const x2 = vx2 ** p.map(j + 1, 0, cc, px1, px2) * p.width
				const x3 = x1
				const x4 = x2
				const y1 = vy1 ** p.map(i, 0, cc, py1, py2) * p.height
				const y2 = vy2 ** p.map(i + 1, 0, cc, py1, py2) * p.height
				const y3 = vy2 ** p.map(i, 0, cc, py1, py2) * p.height
				const y4 = vy1 ** p.map(i + 1, 0, cc, py1, py2) * p.height

				const a: Point = { x: x1, y: y1 }
				const b: Point = { x: x2, y: y2 }
				const c: Point = { x: x3, y: y3 }
				const d: Point = { x: x4, y: y4 }

				// Bow tie a, b, d, c: two colors on its two diagonals
				bowTie(a, b, d, c, rcol(), rcol())

				const shadowClear = rgba(BLACK, 0)
				const shadow = rgba(BLACK, 30)
				gradientFill(
					[a, d, { x: x4 + off, y: y4 - off }, { x: x1 - off, y: y1 - off }],
					[1, 1, 0, 0],
					shadowClear,
					shadow,
				)
				gradientFill(
					[d, b, { x: x2 + off, y: y2 + off }, { x: x4 + off, y: y4 - off }],
					[1, 1, 0, 0],
					shadowClear,
					shadow,
				)
				gradientFill(
					[b, c, { x: x3 - off, y: y3 + off }, { x: x2 + off, y: y2 + off }],
					[1, 1, 0, 0],
					shadowClear,
					shadow,
				)
				gradientFill(
					[c, a, { x: x1 - off, y: y1 - off }, { x: x3 - off, y: y3 + off }],
					[1, 1, 0, 0],
					shadowClear,
					shadow,
				)

				// Bow tie a, b, c, d
				bowTie(a, b, c, d, rcol(), rcol())

				const c1 = rcol()
				let c2 = rcol()
				let guard = 0
				while (sameColor(c1, c2) && guard++ < 100) c2 = rcol()
				const cx = (x1 + x2) * 0.5
				const cy = (y1 + y2) * 0.5

				for (let l = 0; l < 4; l++) {
					const r =
						p.noise(des + cx * det, des + cy * det) * p.map(l, 0, 4, 0.4, 0)
					const rw = (x2 - x1) * r
					const rh = (y2 - y1) * r
					const res = p.floor(p.max(4, p.max(rw, rh) * p.PI))
					if (rw === 0 || rh === 0) continue
					// The fan of res triangles shades linearly from c1 (top) to c2 (bottom), and its
					// shadow fades from alpha 10 to 0 between the outline and twice its size
					ctx.save()
					ctx.translate(cx, cy)
					ctx.scale(rw, rh)
					const ring = ctx.createRadialGradient(0, 0, 1, 0, 0, 2)
					ring.addColorStop(0, rgba(BLACK, 10))
					ring.addColorStop(1, rgba(BLACK, 0))
					ctx.fillStyle = ring
					ctx.beginPath()
					polygonPath(res, 2)
					polygonPath(res, 1, true)
					ctx.fill()
					const fan = ctx.createLinearGradient(0, -1, 0, 1)
					fan.addColorStop(0, rgba(c1, 255))
					fan.addColorStop(1, rgba(c2, 255))
					ctx.fillStyle = fan
					ctx.beginPath()
					polygonPath(res, 1)
					ctx.fill()
					ctx.restore()
				}
			}
		}
	}

	// Regular polygon of res vertices on a circle of radius r, starting at angle 0
	const polygonPath = (res: number, r: number, reverse = false): void => {
		const da = (p.TAU / res) * (reverse ? -1 : 1)
		ctx.moveTo(r, 0)
		for (let k = 1; k < res; k++)
			ctx.lineTo(p.cos(da * k) * r, p.sin(da * k) * r)
		ctx.closePath()
	}

	// Self-intersecting quad p0 p1 p2 p3 (colors c1, c1, c2, c2), filled as Processing tessellates it:
	// two triangles meeting where p0-p1 crosses p2-p3, the crossing taking the mean color
	const bowTie = (
		p0: Point,
		p1: Point,
		p2: Point,
		p3: Point,
		c1: Rgb,
		c2: Rgb,
	): void => {
		const center = intersection(p0, p1, p2, p3)
		const from = rgba(c1, 255)
		const to = rgba(c2, 255)
		if (!center) {
			gradientFill([p0, p1, p2, p3], [0, 0, 1, 1], from, to, 0.3)
			return
		}
		gradientFill([center, p1, p2], [0.5, 0, 1], from, to, 0.3)
		gradientFill([center, p3, p0], [0.5, 1, 0], from, to, 0.3)
	}

	// Crossing point of segments a-b and c-d, or null when they do not cross
	const intersection = (
		a: Point,
		b: Point,
		c: Point,
		d: Point,
	): Point | null => {
		const den = (b.x - a.x) * (d.y - c.y) - (b.y - a.y) * (d.x - c.x)
		if (Math.abs(den) < 1e-9) return null
		const t = ((c.x - a.x) * (d.y - c.y) - (c.y - a.y) * (d.x - c.x)) / den
		const u = ((c.x - a.x) * (b.y - a.y) - (c.y - a.y) * (b.x - a.x)) / den
		if (t < 0 || t > 1 || u < 0 || u > 1) return null
		return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
	}

	const fillPolygon = (points: Point[]): void => {
		ctx.beginPath()
		ctx.moveTo(points[0].x, points[0].y)
		for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y)
		ctx.closePath()
		ctx.fill()
	}

	// Polygon whose color goes from colA (t = 0) to colB (t = 1); t is affine, set by the first three points
	const gradientFill = (
		points: Point[],
		ts: number[],
		colA: string,
		colB: string,
		grow = 0,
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

	const sameColor = (a: Rgb, b: Rgb): boolean =>
		new Set(colors.map((hex) => hex.toLowerCase())).size > 1 &&
		a[0] === b[0] &&
		a[1] === b[1] &&
		a[2] === b[2]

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
		algorithmName: "flat",
	})
}

new p5(sketch)
