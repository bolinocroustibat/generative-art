import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Bloom = { x: number; y: number; s: number }

const ATTEMPTS = 14000

// Packed flowers: each one a whorl of translucent petals tilted in 3D around a speckled core.
// Drawn in a 960 x 960 space, scaled to the canvas, a few flowers per frame.
const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let width = 960
	let height = 960
	let eyeZ = 1
	let desCol = 0
	let detSize = 0
	let detAmp = 0
	let det = 0
	let blooms: Bloom[] = []
	let attempt = ATTEMPTS
	let growth: Generator<void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = (await getColorPalette()).map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => colors[p.floor(p.random(colors.length))]

	const lerpRgb = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]

	const getColor = (value: number): Rgb => {
		const v = Math.abs(value) % colors.length
		const c1 = colors[Math.floor(v) % colors.length]
		const c2 = colors[Math.floor(v + 1) % colors.length]
		return lerpRgb(c1, c2, (v % 1) ** 0.2)
	}

	const rgba = (c: Rgb, alpha: number): string =>
		`rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},${alpha / 255})`

	// Sets the transform to the scaled space, then translate(x, y) and rotate(angle)
	const place = (x: number, y: number, angle: number): void => {
		const ratio = unit * p.pixelDensity()
		const c = Math.cos(angle) * ratio
		const s = Math.sin(angle) * ratio
		ctx.setTransform(c, s, -s, c, x * ratio, y * ratio)
	}

	// Perspective camera looking at the middle of the picture plane, 60 degree field of view
	const project = (x: number, y: number, z: number): [number, number] => {
		const k = eyeZ / (eyeZ - z)
		return [width / 2 + (x - width / 2) * k, height / 2 + (y - height / 2) * k]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		unit = p.min(p.width, p.height) / 960
		width = p.width / unit
		height = p.height / unit
		eyeZ = height / 2 / Math.tan(Math.PI / 6)
		p.background(60)

		const detRot = p.random(0.005)
		ctx.globalCompositeOperation = "source-over"
		for (let k = 0; k < 10000; k++) {
			const x = p.random(width)
			const y = p.random(height)
			place(x, y, p.noise(x * detRot, y * detRot) * p.TAU * 2)
			ctx.fillStyle = `rgba(0,0,0,${p.random(60) / 255})`
			ctx.fillRect(0, 0, 10, 100)
		}

		desCol = p.random(colors.length)
		detSize = p.random(0.02)
		detAmp = p.random(0.03)
		det = p.random(4.1)
		blooms = []
		attempt = 0
		growth = blossom()
	}

	// Yields now and then so a large flower spreads over several frames
	function* tryBloom(): Generator<void> {
		const x = p.random(width)
		const y = p.random(height)
		const sn = simplexNoise(x * detSize, y * detSize) * 0.5 + 0.3
		// A negative base has no real power: no flower grows there
		if (sn < 0) return
		let s = sn ** 2.2 + 0.2
		s *= p.noise(x * detAmp, y * detAmp) ** 0.5 * 940
		s *= p.random(0.4, 1)

		for (const other of blooms) {
			if (Math.hypot(x - other.x, y - other.y) < (s + other.s) * 0.5) return
		}
		blooms.push({ x, y, s })

		const valCol = desCol + Math.sqrt(s) * 0.4
		let col = lerpRgb([255, 255, 255], getColor(valCol), p.random(0.6, 1))
		col = lerpRgb([0, 0, 0], col, p.random(0.8, 1))
		const col2 = getColor(valCol + 3.2)

		// Petals: rects turned around the center, then tilted around X and Y
		let res = Math.trunc(s * p.PI * 3.5)
		const ratio = unit * p.pixelDensity()
		ctx.setTransform(ratio, 0, 0, ratio, 0, 0)
		ctx.fillStyle = rgba(col, 20)
		ctx.strokeStyle = "rgba(255,255,255,0.008)"
		ctx.lineWidth = 1
		const amp = p.random(0.6, 1.6)
		const mw = p.random(p.random(0.3, 0.8), 1)
		const mh = p.random(p.random(0.3, 0.8), 1)
		const rotx = p.random(-0.8, 0.8)
		const roty = p.random(-0.8, 0.8)
		const da = p.random(p.TAU)
		const cx = Math.cos(rotx)
		const sx = Math.sin(rotx)
		const cy = Math.cos(roty)
		const sy = Math.sin(roty)
		for (let k = 0; k < res; k++) {
			const ang = da + p.map(k, 0, res, 0, p.TAU * 3)
			const ca = Math.cos(ang)
			const sa = Math.sin(ang)
			const w =
				p.noise(x + ca * det, y + sa * det) * s * amp * p.random(0.8, 1) * mw
			const h =
				p.noise(y + sa * det, x + ca * det) * s * amp * p.random(0.8, 1) * mh
			ctx.globalCompositeOperation =
				p.random(1) < 0.1 ? "lighter" : "source-over"
			const left = w * 0.02
			const top = h * 0.02
			const corners: [number, number][] = [
				[left, top],
				[left + w, top],
				[left + w, top + h],
				[left, top + h],
			]
			ctx.beginPath()
			let visible = true
			for (let c = 0; c < 4; c++) {
				const [px, py] = corners[c]
				const x1 = px * cy
				const y1 = py * cx + px * sy * sx
				const z1 = py * sx - px * sy * cx
				if (z1 > eyeZ * 0.9) visible = false
				const [qx, qy] = project(
					x + x1 * ca - y1 * sa,
					y + x1 * sa + y1 * ca,
					z1,
				)
				if (c === 0) ctx.moveTo(qx, qy)
				else ctx.lineTo(qx, qy)
			}
			if (!visible) continue
			ctx.closePath()
			ctx.fill()
			ctx.stroke()
		}

		// Core: a disc of tiny specks
		const r = s * 0.08
		res = Math.trunc(r * r * p.PI * 50)
		for (let k = 0; k < res; k++) {
			const ang = p.random(p.TAU)
			const d = r * Math.sqrt(p.random(1)) * p.random(0.6, 1)
			ctx.fillStyle = rgba(lerpRgb(rcol(), col2, p.random(0.8, 1)), 40)
			ctx.globalCompositeOperation =
				p.random(1) < 0.01 ? "lighter" : "source-over"
			place(x + Math.cos(ang) * d, y + Math.sin(ang) * d, ang)
			const rw = p.random(s * 0.012) * p.random(0.5, 1)
			const rh = p.random(s * 0.01) * p.random(0.5, 1)
			ctx.fillRect(0, 0, rw, rh)
			if (k % 2000 === 1999) yield
		}
	}

	function* blossom(): Generator<void> {
		while (attempt < ATTEMPTS) {
			yield* tryBloom()
			attempt++
			yield
		}
	}

	p.draw = (): void => {
		if (!growth) return
		const start = performance.now()
		ctx.save()
		while (performance.now() - start < 40) {
			if (growth.next().done) {
				growth = null
				break
			}
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "florchi",
	})
}

new p5(sketch)
