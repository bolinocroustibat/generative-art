import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960; everything is drawn in those units and scaled to the canvas
const REF = 960
// Time spent drawing circles per frame, in milliseconds
const FRAME_BUDGET = 60

type Rgb = [number, number, number]
type Point = [number, number]
type Vec3 = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	const rgbCache = new Map<string, Rgb>()
	let unit = 1
	let W = REF
	let H = REF
	let gs = 1
	let grid = 1
	let circleCount = 0
	let circleIndex = 0
	let drawing = false
	// The circles carry the stroke color of the previous circle's arcs
	let strokeColor: string | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// Circles are drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (!drawing) return
		const start = performance.now()
		p.push()
		p.scale(unit)
		while (
			circleIndex < circleCount &&
			performance.now() - start < FRAME_BUDGET
		) {
			drawCircle()
			circleIndex++
		}
		if (circleIndex >= circleCount) {
			drawTiles()
			drawing = false
			p.noLoop()
			ctx.canvas.dataset.done = "true"
		}
		p.pop()
	}

	const generate = (): void => {
		// The original picks the background before seeding
		const back = rcol()
		p.background(back)

		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(4, 0.5)

		unit = p.min(p.width, p.height) / REF
		W = p.width / unit
		H = p.height / unit

		p.push()
		p.scale(unit)
		p.strokeWeight(1)

		// Wireframe cubes far behind the picture plane
		p.noFill()
		for (let j = 0; j < 60; j++) {
			const cx = W / 2 + W * p.random(-1, 1)
			const cy = H / 2 + H * p.random(-1, 1)
			p.stroke(rcol())
			const rx = p.random(p.TWO_PI)
			const ry = p.random(p.TWO_PI)
			const rz = p.random(p.TWO_PI)
			wireBox(cx, cy, -2000, rx, ry, rz, REF * 0.1 * p.random(1))
		}

		grid = p.floor(REF / 2 ** p.floor(p.random(p.random(7, 8), 9)))
		gs = REF / grid
		let gc = rcol()
		while (gc === back && colors.length > 1) gc = rcol()
		p.stroke(withAlpha(gc, 120))
		p.noFill()
		const cols = p.ceil(W / gs)
		const rows = p.ceil(H / gs)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				p.rect(i * gs, j * gs, gs, gs)
			}
		}

		p.noStroke()
		for (let i = 0; i < cols * rows * 0.1; i++) {
			const x = p.floor(p.random(cols + 1)) * gs
			const y = p.floor(p.random(rows + 1)) * gs
			p.fill(rcol())
			p.ellipse(x + 0.5, y + 0.5, gs * 0.1, gs * 0.1)
		}
		p.pop()

		p.noiseDetail(3, 0.5)
		circleCount = p.floor(p.random(80, p.random(120, 200)) * 0.6)
		circleIndex = 0
		// The first circle follows the noStroke() of the grid dots
		strokeColor = null
		drawing = true
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	const drawCircle = (): void => {
		let x = p.random(W)
		let y = p.random(H)
		const s = REF * p.random(1) * p.random(1) * p.random(1)

		if (p.random(1) < 0.4) {
			x -= x % gs
			y -= y % gs
		}

		const s1 = p.random(s * 0.5, s)
		if (strokeColor) p.stroke(strokeColor)
		else p.noStroke()
		p.fill(rcol())
		p.ellipse(x, y, s1, s1)

		p.noStroke()
		arc2(x, y, s1, s1 * 1.2, 0, p.TWO_PI, rcol(), 30, 0)

		const a = p.random(p.TWO_PI)
		for (let i = 0; i < 80; i++) {
			const da = i * 0.026
			arc2(x, y, s1 + 1, s1 * 1.08, a + da, a + 0.02 + da, rcol(), 130, 190)
		}

		// Speckles inside the circle, cut by noise
		const cc = p.floor(s1 * s1 * p.PI * 0.01)
		const det = s * 0.004 * 0.001
		const adt = p.random(0.1, 0.2)
		const des = p.random(1000)
		const npv = p.random(0.4, 0.5)
		let a1 = p.random(0.9, 1)
		const a2 = p.random(0.9, 1)
		ctx.save()
		for (let i = 0; i < cc; i++) {
			const ang = p.random(p.TWO_PI)
			const dis = s1 * p.atan(p.random(p.HALF_PI)) * 0.45
			const xx = x + p.cos(ang) * dis
			const yy = y + p.sin(ang) * dis
			const ss = p.random(1.6, 2.2) * 1.2
			const noi =
				p.noise(des + xx * det * a1, des + yy * det * a2) +
				p.noise(des + xx * det * a1 * adt, des + yy * det * a2 * adt) * 0.3
			if (noi > npv) continue
			ctx.fillStyle = "rgba(0,0,0,0.47)"
			ctx.beginPath()
			ctx.arc(xx, yy, ss * 0.5, 0, p.TWO_PI)
			ctx.fill()
			ctx.fillStyle = rcol()
			ctx.beginPath()
			ctx.arc(xx, yy, ss * 0.4, 0, p.TWO_PI)
			ctx.fill()
		}
		ctx.restore()

		const s2 = p.random(s1)
		p.fill(rcol())
		p.ellipse(x, y, s2, s2)

		arc2(x, y, s2, s2 * 1.2, 0, p.TWO_PI, rcol(), 12, 0)

		p.noFill()
		const ccc = p.floor(p.random(2, p.random(2, 60)))
		a1 = p.random(p.TWO_PI)
		const amp = p.random(p.TWO_PI)
		const da = amp / ccc
		strokeColor = rcol()
		p.stroke(strokeColor)
		for (let i = 0; i < ccc; i++) {
			const ang = a1 + da * i
			const end = ang + da * p.random(1)
			if (s > 0 && end > ang) p.arc(x, y, s, s, ang, end)
		}
	}

	// Outlined tiles with a fading halo on each side
	const drawTiles = (): void => {
		const alp = 40
		const cols = p.ceil(W / gs)
		const rows = p.ceil(H / gs)
		for (let i = 0; i < grid * 4; i++) {
			const xx = p.floor(p.random(cols * 4 + 1)) * gs * 0.25
			const yy = p.floor(p.random(rows * 4 + 1)) * gs * 0.25
			const col = rcol()
			p.noFill()
			p.stroke(col)
			p.rect(xx, yy, gs, gs)
			p.noStroke()

			const o = gs * 0.2
			fadeQuad(
				[
					[xx + gs, yy],
					[xx, yy],
					[xx - o, yy - o],
					[xx + gs + o, yy - o],
				],
				col,
				alp,
			)
			fadeQuad(
				[
					[xx, yy],
					[xx, yy + gs],
					[xx - o, yy + gs + o],
					[xx - o, yy - o],
				],
				col,
				alp,
			)
			fadeQuad(
				[
					[xx, yy + gs],
					[xx + gs, yy + gs],
					[xx + gs + o, yy + gs + o],
					[xx - o, yy + gs + o],
				],
				col,
				alp,
			)
			fadeQuad(
				[
					[xx + gs, yy + gs],
					[xx + gs, yy],
					[xx + gs + o, yy - o],
					[xx + gs + o, yy + gs + o],
				],
				col,
				alp,
			)
			// The original's center dot is filled with alpha 0, so it is invisible
		}
	}

	// Processing box() outline under the default perspective camera
	const wireBox = (
		cx: number,
		cy: number,
		cz: number,
		rx: number,
		ry: number,
		rz: number,
		size: number,
	): void => {
		const h = size * 0.5
		const eyeZ = (H * 0.5) / p.tan(p.PI / 6)
		const corners: Point[] = []
		for (let k = 0; k < 8; k++) {
			let v: Vec3 = [k & 1 ? h : -h, k & 2 ? h : -h, k & 4 ? h : -h]
			v = rotateZ(v, rz)
			v = rotateY(v, ry)
			v = rotateX(v, rx)
			const z = cz + v[2]
			const f = eyeZ / (eyeZ - z)
			corners.push([
				W * 0.5 + (cx + v[0] - W * 0.5) * f,
				H * 0.5 + (cy + v[1] - H * 0.5) * f,
			])
		}
		for (let a = 0; a < 8; a++) {
			for (const bit of [1, 2, 4]) {
				const b = a | bit
				if (b === a) continue
				p.line(corners[a][0], corners[a][1], corners[b][0], corners[b][1])
			}
		}
	}

	const rotateX = (v: Vec3, a: number): Vec3 => [
		v[0],
		v[1] * Math.cos(a) - v[2] * Math.sin(a),
		v[1] * Math.sin(a) + v[2] * Math.cos(a),
	]

	const rotateY = (v: Vec3, a: number): Vec3 => [
		v[0] * Math.cos(a) + v[2] * Math.sin(a),
		v[1],
		-v[0] * Math.sin(a) + v[2] * Math.cos(a),
	]

	const rotateZ = (v: Vec3, a: number): Vec3 => [
		v[0] * Math.cos(a) - v[1] * Math.sin(a),
		v[0] * Math.sin(a) + v[1] * Math.cos(a),
		v[2],
	]

	// Ring sector from diameter s1 to s2, fading from alp1 to alp2 (Processing per-vertex alpha)
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		hex: string,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = Math.abs(s1 * 0.5)
		const r2 = Math.abs(s2 * 0.5)
		if (r1 === r2) return
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, rgba(hex, r1 < r2 ? alp1 : alp2))
		gradient.addColorStop(1, rgba(hex, r1 < r2 ? alp2 : alp1))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, a1, a2)
		ctx.arc(x, y, inner, a2, a1, true)
		ctx.closePath()
		ctx.fill()
		ctx.restore()
	}

	// Quad whose first edge has the color at `alpha` and whose opposite, parallel edge is transparent
	const fadeQuad = (
		quad: [Point, Point, Point, Point],
		hex: string,
		alpha: number,
	): void => {
		const [a, b, c, d] = quad
		const ex = b[0] - a[0]
		const ey = b[1] - a[1]
		const len = Math.hypot(ex, ey) || 1
		const nx = -ey / len
		const ny = ex / len
		const dist = (c[0] - a[0]) * nx + (c[1] - a[1]) * ny
		const gradient = ctx.createLinearGradient(
			a[0],
			a[1],
			a[0] + nx * dist,
			a[1] + ny * dist,
		)
		gradient.addColorStop(0, rgba(hex, alpha))
		gradient.addColorStop(1, rgba(hex, 0))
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

	const rgbOf = (hex: string): Rgb => {
		let rgb = rgbCache.get(hex)
		if (!rgb) {
			const c = p.color(hex)
			rgb = [p.red(c), p.green(c), p.blue(c)]
			rgbCache.set(hex, rgb)
		}
		return rgb
	}

	const rgba = (hex: string, alpha: number): string => {
		const rgb = rgbOf(hex)
		return `rgba(${rgb[0]},${rgb[1]},${rgb[2]},${alpha / 255})`
	}

	const withAlpha = (hex: string, alpha: number): p5.Color => {
		const rgb = rgbOf(hex)
		return p.color(rgb[0], rgb[1], rgb[2], alpha)
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circles005",
	})
}

new p5(sketch)
