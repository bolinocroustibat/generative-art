import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas
const SPACE = 960
// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40

type Rgb = [number, number, number]
type Point = { x: number; y: number; z: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[]
	let ctx: CanvasRenderingContext2D
	let steps: Generator<void> | null = null
	let detCol = 0
	let desCol = 0
	let detDes = 0
	let desDes = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D

		const palette = await getColorPalette()
		colors = palette.map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	// Flowers are drawn over several frames; the random state carries over
	p.draw = (): void => {
		if (!steps) return
		const start = performance.now()
		while (performance.now() - start < FRAME_BUDGET) {
			if (steps.next().done) {
				steps = null
				ctx.setTransform(1, 0, 0, 1, 0, 0)
				ctx.globalCompositeOperation = "source-over"
				ctx.canvas.dataset.done = "true"
				p.noLoop()
				return
			}
		}
	}

	const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

	const lerpRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
		lerp(a[0], b[0], t),
		lerp(a[1], b[1], t),
		lerp(a[2], b[2], t),
	]

	const WHITE: Rgb = [255, 255, 255]

	const rgba = (c: Rgb, alpha: number): string =>
		`rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(255, alpha)) / 255})`

	const getColor = (value: number): Rgb => {
		const v = Math.abs(value) % colors.length
		const c1 = colors[Math.floor(v % colors.length)]
		const c2 = colors[Math.floor((v + 1) % colors.length)]
		return lerpRgb(c1, c2, (v % 1) ** 0.3)
	}

	// Sets a transform from the 960 space (offset by x, y, scaled by s) to device pixels
	const setTransform = (x = 0, y = 0, s = 1): void => {
		const d = p.pixelDensity()
		const scale = Math.min(p.width, p.height) / SPACE
		const ox = (p.width - SPACE * scale) / 2
		const oy = (p.height - SPACE * scale) / 2
		const k = d * scale * s
		ctx.setTransform(k, 0, 0, k, d * (ox + x * scale), d * (oy + y * scale))
	}

	const def = (x: number, y: number): [number, number] => {
		const nx =
			x + (p.noise(desDes + detDes * x, desDes + detDes * y, 999) * 2 - 1) * 12
		const ny =
			y + (p.noise(desDes + detDes * nx, desDes + detDes * y, 111) * 2 - 1) * 12
		return [nx, ny]
	}

	// Dark background; the dart throwing below only advances the random state
	const back = (): void => {
		p.background(10)
		const points: Point[] = []
		const det = p.random(0.02)
		for (let i = 0; i < 10000; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = (3 + p.noise(x * det, y * det) ** 1.5 * 45) * 0.3
			let add = true
			for (const other of points) {
				const dd = (s + other.z) * 0.5
				if (Math.abs(other.x - x) > dd || Math.abs(other.y - y) > dd) continue
				if (Math.hypot(x - other.x, y - other.y) < dd) {
					add = false
					break
				}
			}
			if (add) points.push({ x, y, z: s })
		}
		detDes = p.random(0.01)
		desDes = p.random(1000)
		for (let i = 0; i < points.length; i++) {
			if (p.random(1) < 0.1) continue
			p.random(1)
		}
	}

	// Brush strokes fanning out along the segment from (x1, y1) to (x2, y2)
	const lines = (x1: number, y1: number, x2: number, y2: number): void => {
		const dis = Math.hypot(x2 - x1, y2 - y1)
		const ang = Math.atan2(y2 - y1, x2 - x1)
		const seg = Math.floor(dis * 6)
		for (let i = 0; i <= seg; i++) {
			ctx.globalCompositeOperation =
				p.random(1) < 0.2 ? "lighter" : "source-over"
			const v = (i / seg) ** 2
			const xx = lerp(x1, x2, v)
			const yy = lerp(y1, y2, v)
			const ar = Math.PI * 0.5 * (0.1 + v ** 3) * p.random(1) * p.random(1)
			ctx.lineWidth = dis * v ** 0.8 * 0.006 * p.random(0.6, 1)
			const noi =
				p.noise(xx * detCol * 2, yy * detCol * 2) * 2 * colors.length +
				desCol +
				p.random(p.random(1), 1) * p.random(p.random(1), 1)
			const col = getColor(noi)
			ctx.strokeStyle = rgba(col, p.random(p.random(255), 255))
			let r = dis * 0.2 * v ** 4
			ctx.beginPath()
			ctx.moveTo(xx, yy)
			ctx.lineTo(xx + Math.cos(ang - ar) * r, yy + Math.sin(ang - ar) * r)
			ctx.stroke()
			r = dis * 0.4 * v
			ctx.strokeStyle = rgba(col, p.random(p.random(255), 255) * 0.6)
			ctx.beginPath()
			ctx.moveTo(xx, yy)
			ctx.lineTo(xx + Math.cos(ang + ar) * r, yy + Math.sin(ang + ar) * r)
			ctx.stroke()
		}
		ctx.globalCompositeOperation = "source-over"
	}

	// Links the points with a minimum spanning tree
	const connects = (points: Point[]): void => {
		const reached: Point[] = []
		const unreached = [...points]
		if (unreached.length > 0) {
			const ind = p.floor(p.random(unreached.length))
			reached.push(unreached[ind])
			unreached.splice(ind, 1)
		}
		while (unreached.length > 0) {
			let record = 10000
			let rIndex = 0
			let uIndex = 0
			for (let i = 0; i < reached.length; i++) {
				for (let j = 0; j < unreached.length; j++) {
					const d = Math.hypot(
						reached[i].x - unreached[j].x,
						reached[i].y - unreached[j].y,
					)
					if (d < record) {
						record = d
						rIndex = i
						uIndex = j
					}
				}
			}
			lines(
				reached[rIndex].x,
				reached[rIndex].y,
				unreached[uIndex].x,
				unreached[uIndex].y,
			)
			reached.push(unreached[uIndex])
			unreached.splice(uIndex, 1)
		}
	}

	// An arc whose alpha fades in from alp1 to alp2, drawn in four steps
	const arc2 = (
		x: number,
		y: number,
		s: number,
		a1In: number,
		a2In: number,
		col: Rgb,
		alp1: number,
		alp2: number,
		alt: number,
		desAng: number,
	): void => {
		const r = s * 0.5
		const a1 = Math.min(a1In, a2In)
		const a2 = Math.max(a1In, a2In)
		const res = Math.floor((a2 - a1) * r * Math.PI * 0.1)
		if (res < 2) return
		const chunks = Math.min(4, res - 1)
		for (let c = 0; c < chunks; c++) {
			const from = Math.floor(((res - 1) * c) / chunks)
			const to = Math.floor(((res - 1) * (c + 1)) / chunks)
			const mid = (from + to) / 2 / (res - 1)
			ctx.strokeStyle = rgba(col, lerp(alp1, alp2, mid))
			ctx.beginPath()
			for (let i = from; i <= to; i++) {
				const v = i / (res - 1)
				const a = lerp(a1, a2, v)
				const mod =
					1 + Math.sin(v * Math.PI) * alt + Math.cos(a * res + desAng) * 0.001
				const px = x + Math.cos(a) * r * mod
				const py = y + Math.sin(a) * r * mod
				if (i === from) ctx.moveTo(px, py)
				else ctx.lineTo(px, py)
			}
			ctx.stroke()
		}
	}

	// A spiral of arcs around (cx, cy)
	function* flower(cx: number, cy: number, scaIn: number): Generator<void> {
		const sca =
			scaIn *
			p.random(p.random(1), 1) *
			1.6 *
			lerp(1, p.map(cy, 0, SPACE, 0.2, 1.2), p.random(1))
		setTransform(cx, cy, sca)

		const desAng = p.random(Math.PI * 2)
		const cc = p.floor(p.random(3, 8))
		for (let k = 0; k < cc; k++) {
			const noi =
				p.noise(cx * detCol, cy * detCol) * 2 * colors.length +
				desCol +
				p.random(p.random(1), 1) * p.random(p.random(1), 1)
			let c1 = lerpRgb(getColor(noi), WHITE, p.random(0.1) * p.random(1))
			let c2 = lerpRgb(getColor(noi), WHITE, p.random(0.1) * p.random(1))
			if (p.random(1) < 0.2) c1 = lerpRgb(c1, WHITE, p.random(p.random(0.8, 1)))
			if (p.random(1) < 0.2) c2 = lerpRgb(c2, WHITE, p.random(p.random(0.8, 1)))

			const amp = p.random(1, p.random(2.5, 3.5) * 0.8) * 1.2
			const rot = amp * Math.PI * 2
			const sub = Math.floor(p.random(4000, 8000) * 0.6 * amp)
			const r1 = SPACE * p.random(0.4, 0.6) * 0.05 * 0.5
			const r2 = SPACE * p.random(0.7, 0.9) * 0.06 * 0.5
			const pwrR = p.random(0.5, 1.5)
			const s1 = SPACE * p.random(0.3, 0.6) * 0.04
			const s2 = SPACE * p.random(0.6, 0.8) * 0.04
			const pwrS = p.random(0.5, 1.5)
			const da = rot / sub
			const oscAmp = p.random(5, 16) * p.random(1) * p.random(2)
			const alt = p.random(-0.4, 0.4) * p.random(1)

			for (let i = 0; i < sub; i++) {
				if (i % 200 === 0) {
					yield
					setTransform(cx, cy, sca)
				}
				const v = i / sub
				const r = lerp(r1, r2, v) ** pwrR
				const a = da * i
				const s = lerp(s1, s2, v) ** pwrS
				const col = lerpRgb(c1, c2, v)
				const alp = 26 * Math.sin(Math.PI * v) * p.random(0.6, 1) - p.random(2)
				ctx.lineWidth = 1.2 * Math.sin(Math.PI * v) ** 1.2

				const det = 0.002 * v
				const b = v * Math.PI * 2
				let a1 =
					((simplexNoise(
						100 + Math.cos(b) * det * r,
						Math.sin(b) * det * r,
						k * 10,
					) *
						2 -
						1) *
						Math.PI *
						8) %
					(Math.PI * 2)
				let a2 =
					((simplexNoise(
						Math.cos(b) * det * r,
						100 + Math.sin(b) * det * r,
						k * 10,
					) *
						2 -
						1) *
						Math.PI *
						8) %
					(Math.PI * 2)
				const mm = Math.min(a1, a2)
				a2 = Math.max(a2, a1)
				a1 = mm

				const osc =
					1 +
					Math.sin(v ** 2.4 * Math.PI * 2 * oscAmp) * 0.24 +
					Math.sin(a * 6) * 0.2
				let xx = Math.cos(a) * r * osc
				let yy = Math.sin(a) * r * osc
				xx += Math.cos(xx * 2.01) * 1.8
				yy += Math.sin(yy * 2.01) * 1.8
				const [px, py] = def(xx, yy)
				arc2(px, py, s, a1, a2, col, 0, alp * 0.6, alt, desAng)

				if (p.random(1) < 0.2) {
					const dot = lerpRgb(col, WHITE, p.random(1))
					ctx.globalCompositeOperation = "lighter"
					ctx.fillStyle = rgba(dot, p.random(60))
					const ss = s * 0.012 * p.random(0.4, 0.8)
					a2 *= p.random(1)
					ctx.fillRect(
						px + Math.cos(a2) * r - ss / 2,
						py + Math.sin(a2) * r - ss / 2,
						ss,
						ss,
					)
					ctx.globalCompositeOperation = "source-over"
				}
			}
		}
	}

	function* run(): Generator<void> {
		detDes = p.random(0.01)
		desDes = p.random(10000)
		back()
		setTransform()

		detCol = p.random(0.004, 0.008) * p.random(1)
		desCol = p.random(colors.length)
		const points: Point[] = []
		for (let jj = -2; jj <= 2; jj++) {
			for (let ii = -2; ii <= 2; ii++) {
				let cx = SPACE * (0.5 + ii * 0.21 + p.random(-0.12, 0.12))
				let cy = SPACE * (0.5 + jj * 0.21 + p.random(-0.12, 0.12))
				cx = lerp(
					cx,
					SPACE * 0.5,
					p.random(0.7, 1) * p.random(0.2, 1) * p.random(1.4),
				)
				cy = lerp(
					cy,
					SPACE * 0.5,
					p.random(0.7, 1) * p.random(0.2, 1) * p.random(1.4),
				)
				const sca = 0.8 + p.random(0.8, 1.4) * p.random(0.4, 1.2)
				points.push({ x: cx, y: cy, z: sca })
			}
		}
		ctx.lineCap = "round"
		connects(points)
		yield

		for (const point of points) {
			yield* flower(point.x, point.y, point.z)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.canvas.dataset.done = "false"
		steps = run()
		p.loop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "fffrrr",
	})
}

new p5(sketch)
