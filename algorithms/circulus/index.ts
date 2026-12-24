import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const BASE = 960
// Camera distance of a 60 degree field of view over the 960 space
const EYE_Z = BASE / 2 / Math.tan(Math.PI / 6)
// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40

type Rgb = [number, number, number]
// Row-major 3 x 4 affine matrix
type Mat = number[]

const multiply = (a: Mat, b: Mat): Mat => {
	const out: Mat = new Array(12)
	for (let r = 0; r < 3; r++) {
		for (let c = 0; c < 4; c++) {
			let v =
				a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c]
			if (c === 3) v += a[r * 4 + 3]
			out[r * 4 + c] = v
		}
	}
	return out
}
const translation = (x: number, y: number, z: number): Mat => [
	1,
	0,
	0,
	x,
	0,
	1,
	0,
	y,
	0,
	0,
	1,
	z,
]
const rotationX = (a: number): Mat => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return [1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]
}
const rotationY = (a: number): Mat => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return [c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]
}
const rotationZ = (a: number): Mat => {
	const c = Math.cos(a)
	const s = Math.sin(a)
	return [c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgb: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let time = 0
	let res = 0
	let detCol = 0
	let base: Mat = translation(0, 0, 0)
	// Ring being drawn and next point on it
	let ringIndex = 0
	let pointIndex = 0
	let ring: { z: number; rad: number; tt: number; dz: number } | null = null
	const ringSteps: number[] = []
	for (let i = 0.02; i <= 1; i += 0.03) ringSteps.push(i)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgb = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number): Rgb => {
		const n = rgb.length
		const v = Math.abs(value) % n
		const c1 = rgb[Math.floor(v) % n]
		const c2 = rgb[Math.floor(v + 1) % n]
		const t = (v % 1) ** 0.6
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		time = p.random(1000000)
		const rx = p.random(-1, 1) * p.random(0.6)
		const ry = p.random(-1, 1) * p.random(0.6)
		base = multiply(
			multiply(translation(0, 0, -200), rotationX(rx)),
			rotationY(ry),
		)
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		res = p.floor(p.random(80, 340) * 2)
		detCol = p.random(0.002)
		ringIndex = 0
		pointIndex = 0
		ring = null
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Screen position and perspective factor of a point in the 960 space
	const project = (m: Mat, x: number, y: number): [number, number, number] => {
		const X = m[0] * x + m[1] * y + m[3]
		const Y = m[4] * x + m[5] * y + m[7]
		const Z = m[8] * x + m[9] * y + m[11]
		const f = EYE_Z / (EYE_Z - Z)
		return [X * f, Y * f, f]
	}

	const dot = (m: Mat, weight: number, style: string): void => {
		const [x, y, f] = project(m, 0, 0)
		ctx.fillStyle = style
		ctx.beginPath()
		ctx.arc(x, y, (weight * f) / 2, 0, Math.PI * 2)
		ctx.fill()
	}

	const segment = (
		m: Mat,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
	): void => {
		const a = project(m, x1, y1)
		const b = project(m, x2, y2)
		ctx.lineWidth = 1.2 * a[2]
		ctx.beginPath()
		ctx.moveTo(a[0], a[1])
		ctx.lineTo(b[0], b[1])
		ctx.stroke()
	}

	const drawPoint = (i: number): void => {
		if (!ring) return
		const { z, rad, tt, dz } = ring
		const v = i / res
		const a = v * p.TWO_PI + tt
		const xx = Math.cos(a) * rad
		const yy = Math.sin(a) * rad
		const desCol = 100
		const col = getColor(
			p.noise(desCol + xx * detCol, desCol + yy * detCol) * 9,
		)
		let dd = rad * (1 + Math.cos(time * 0.001 + v * p.TWO_PI * 10) * 0.4) * 0.18
		let m = multiply(
			base,
			translation(
				xx,
				yy,
				Math.cos(v * p.TWO_PI * 6 + time * 0.001) * rad * 0.02 + dz + z,
			),
		)
		m = multiply(m, rotationZ(a))
		dot(
			m,
			Math.sqrt(rad) * 0.06,
			`rgba(${col[0] | 0},${col[1] | 0},${col[2] | 0},0.94)`,
		)
		const sub = 20
		for (let j = 0; j < sub; j++) {
			const velRot = time * 0.00001
			m = multiply(m, rotationY(time * 0.001 * velRot + v * p.TWO_PI * 2))
			m = multiply(m, rotationX(time * 0.001 * velRot + v * p.TWO_PI * 8))
			const grey = p.random(255) | 0
			ctx.strokeStyle = `rgba(${grey},${grey},${grey},0.196)`
			segment(m, 0, 0, dd, 0)
			const t = (j / sub) ** 2.4
			const r = (col[0] + (255 - col[0]) * t) | 0
			const g = (col[1] + (255 - col[1]) * t) | 0
			const b = (col[2] + (255 - col[2]) * t) | 0
			ctx.strokeStyle = `rgba(${r},${g},${b},0.196)`
			segment(m, 0, 0, dd, 0)
			// The whiskers of one step share a color and go in one path
			ctx.beginPath()
			for (let k = 0; k < 8; k++) {
				const vv = k / 8
				const dx = dd * vv
				const ddd = dd * 1.1 * vv * p.random(0.6, 1)
				const o = project(m, dx, 0)
				const e1 = project(m, dx + ddd * vv, ddd)
				const e2 = project(m, dx + ddd * vv, -ddd)
				ctx.moveTo(o[0], o[1])
				ctx.lineTo(e1[0], e1[1])
				ctx.moveTo(o[0], o[1])
				ctx.lineTo(e2[0], e2[1])
			}
			ctx.stroke()
			m = multiply(m, translation(dd, 0, 0))
			dd *= 0.84
		}
		const oscStr = 1 + Math.cos(tt + v * p.TWO_PI * 8) * 0.3
		dot(m, Math.sqrt(rad) * 0.05 * oscStr, "rgba(255,255,255,0.784)")
	}

	p.draw = (): void => {
		if (ringIndex >= ringSteps.length) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const unit = Math.min(p.width, p.height) / BASE
		ctx.save()
		ctx.translate(p.width / 2, p.height / 2)
		ctx.scale(unit, unit)
		const start = performance.now()
		while (
			ringIndex < ringSteps.length &&
			performance.now() - start < FRAME_BUDGET
		) {
			if (!ring) {
				const i = ringSteps[ringIndex]
				p.random(colors.length)
				const tt = time * p.random(0.000002)
				ring = {
					z: i * 20,
					rad: BASE * 0.7 * i,
					tt,
					dz: Math.cos(tt * 2000) * 20,
				}
				pointIndex = 0
			}
			drawPoint(pointIndex)
			pointIndex++
			if (pointIndex >= res) {
				ring = null
				ringIndex++
			}
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circulus",
	})
}

new p5(sketch)
