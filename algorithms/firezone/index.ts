import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Lines drawn per frame are limited by this time budget, in milliseconds
const FRAME_BUDGET = 40
const LINE_COUNT = 2200
// Quantization of palette positions, alphas and widths, so runs of segments share one stroke
const COLOR_STEPS = 16
const ALPHA_STEP = 3
const WIDTH_STEP = 0.25

type Rgb = [number, number, number]
type Vec3 = [number, number, number]
type Matrix = [Vec3, Vec3, Vec3]

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let rotation: Matrix = [
		[1, 0, 0],
		[0, 1, 0],
		[0, 0, 1],
	]
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0
	let cursor = 0
	// The Processing sketch was 960 x 960
	let unit = 1
	// Processing's default perspective camera distance for a 960 px tall canvas
	const eyeZ = 480 / Math.tan(Math.PI / 6)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	p.draw = (): void => {
		if (cursor >= LINE_COUNT) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const size = 520
		const start = performance.now()
		while (cursor < LINE_COUNT && performance.now() - start < FRAME_BUDGET) {
			lline(
				p.random(-size, size),
				p.random(-size, size),
				p.random(-size, size),
				p.random(-size, size),
				p.random(-size, size),
				p.random(-size, size),
			)
			cursor++
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(252, 251, 254)
		unit = p.min(p.width, p.height) / 960

		desAng = p.random(1000)
		detAng = p.random(0.002, 0.01) * 0.5
		desDes = p.random(1000)
		detDes = p.random(0.002, 0.01) * 0.7

		// rotateX, rotateY, rotateZ applied to every vertex
		const rx = rotationX(p.random(p.TAU))
		const ry = rotationY(p.random(p.TAU))
		const rz = rotationZ(p.random(p.TAU))
		rotation = multiply(multiply(rx, ry), rz)

		cursor = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// A noise-displaced line from (x1, y1, z1) to (x2, y2, z2), thickening and fading in along its length
	const lline = (
		x1: number,
		y1: number,
		z1: number,
		x2: number,
		y2: number,
		z2: number,
	): void => {
		const res = p.floor(p.dist(x1, y1, z1, x2, y2, z2) * 2)
		const pairs = p.random(1) >= 0.4
		ctx.lineJoin = "round"
		ctx.lineCap = pairs ? "butt" : "round"

		let key = ""
		let started = false
		let prev: [number, number] | null = null
		const flush = (): void => {
			if (started) ctx.stroke()
			started = false
		}

		for (let i = 0; i < res; i++) {
			const v = i / res
			const d = desform(p.lerp(x1, x2, v), p.lerp(y1, y2, v), p.lerp(z1, z2, v))
			const col = simplexNoise(
				desAng + d[0] * detAng * 0.18,
				desAng + d[1] * detAng * 0.18,
				desAng + d[2] * detAng * 0.18,
			)
			const screen = project(d)
			if (!screen) {
				flush()
				prev = null
				continue
			}
			// In pair mode, vertices 0-1, 2-3, ... form separate segments
			const opensSegment = pairs && i % 2 === 0
			if (prev && !opensSegment) {
				const position = Math.round(
					(Math.abs(col) % 1) * rgbColors.length * COLOR_STEPS,
				)
				const alpha = Math.round((v ** 1.4 * 240) / ALPHA_STEP) * ALPHA_STEP
				const width = Math.max(
					WIDTH_STEP,
					Math.round((v * 12) / WIDTH_STEP) * WIDTH_STEP,
				)
				const nextKey = `${position}|${alpha}|${width}`
				if (nextKey !== key || !started) {
					flush()
					key = nextKey
					ctx.strokeStyle = paletteColor(position / COLOR_STEPS, alpha)
					ctx.lineWidth = width * unit
					ctx.beginPath()
					ctx.moveTo(prev[0], prev[1])
					started = true
				} else if (pairs) {
					ctx.moveTo(prev[0], prev[1])
				}
				ctx.lineTo(screen[0], screen[1])
			}
			prev = screen
		}
		flush()
	}

	const desform = (x: number, y: number, z: number): Vec3 => {
		const ang1 =
			simplexNoise(
				desAng + x * detAng,
				desAng + y * detAng,
				desAng + z * detAng,
			) *
			p.TAU *
			5
		const ang2 =
			simplexNoise(
				desAng + y * detAng,
				desAng + z * detAng,
				desAng + x * detAng,
			) *
			p.TAU *
			5
		const des =
			simplexNoise(
				desDes + x * detDes,
				desDes + y * detDes,
				desAng + z * detAng,
			) * 30
		return [
			x + Math.cos(ang1) * Math.cos(ang2) * des,
			y + Math.sin(ang1) * Math.cos(ang2) * des,
			z + Math.sin(ang2) * des,
		]
	}

	// Rotates a point and projects it with Processing's default perspective; null behind the near plane
	const project = (point: Vec3): [number, number] | null => {
		const [x, y, z] = transform(rotation, point)
		const depth = eyeZ - z
		if (depth < eyeZ / 10) return null
		const k = (eyeZ / depth) * unit
		return [p.width * 0.5 + x * k, p.height * 0.5 + y * k]
	}

	const paletteColor = (position: number, alpha: number): string => {
		const n = rgbColors.length
		const v = position % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[(Math.floor(v) + 1) % n]
		const t = v % 1
		const r = c1[0] + (c2[0] - c1[0]) * t
		const g = c1[1] + (c2[1] - c1[1]) * t
		const b = c1[2] + (c2[2] - c1[2]) * t
		return `rgba(${r},${g},${b},${alpha / 255})`
	}

	const rotationX = (a: number): Matrix => [
		[1, 0, 0],
		[0, Math.cos(a), -Math.sin(a)],
		[0, Math.sin(a), Math.cos(a)],
	]

	const rotationY = (a: number): Matrix => [
		[Math.cos(a), 0, Math.sin(a)],
		[0, 1, 0],
		[-Math.sin(a), 0, Math.cos(a)],
	]

	const rotationZ = (a: number): Matrix => [
		[Math.cos(a), -Math.sin(a), 0],
		[Math.sin(a), Math.cos(a), 0],
		[0, 0, 1],
	]

	const multiply = (a: Matrix, b: Matrix): Matrix => {
		const out: Matrix = [
			[0, 0, 0],
			[0, 0, 0],
			[0, 0, 0],
		]
		for (let i = 0; i < 3; i++) {
			for (let j = 0; j < 3; j++) {
				out[i][j] = a[i][0] * b[0][j] + a[i][1] * b[1][j] + a[i][2] * b[2][j]
			}
		}
		return out
	}

	const transform = (m: Matrix, v: Vec3): Vec3 => [
		m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
		m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
		m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
	]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "firezone",
	})
}

new p5(sketch)
