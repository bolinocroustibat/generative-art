import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space seen through a perspective camera (60 degree field of
// view), scaled to the canvas. Everything is painted in drawing order, with no depth test,
// and strokes keep their screen width, so the scene is projected by hand onto a 2D canvas.
const SPACE = 960
const EYE_Z = SPACE / 2 / Math.tan(Math.PI / 6)
const NEAR = EYE_Z / 10

// Affine 3D transform, row-major 3 x 4
type Mat = number[]

const identity = (): Mat => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]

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
	let ctx: CanvasRenderingContext2D
	let unit = 1
	let time = 0
	let base: Mat = identity()
	let res = 0
	let detCol = 0
	let ring = 0
	const RINGS = 40

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	p.draw = (): void => {
		if (ring > RINGS) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (ring < RINGS && performance.now() - start < 60) {
			const i = 0.02 + ring * 0.025
			const col = rcol()
			aro(0, 0, i * 20, SPACE * 0.7 * i, res, col)
			ring++
		}
		if (ring === RINGS) {
			boxes()
			ring++
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / SPACE
		time = p.random(1000000)
		const rx = p.random(-1, 1) * p.random(0.4)
		const ry = p.random(-1, 1) * p.random(0.4)
		base = multiply(
			multiply(translation(0, 0, -200), rotationX(rx)),
			rotationY(ry),
		)
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)
		res = p.int(p.random(80, 100) * 2)
		detCol = p.random(0.002)
		ring = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Screen position of a point in model space, or null behind the near plane
	const project = (
		m: Mat,
		x: number,
		y: number,
		z: number,
	): number[] | null => {
		const wx = m[0] * x + m[1] * y + m[2] * z + m[3]
		const wy = m[4] * x + m[5] * y + m[6] * z + m[7]
		const wz = m[8] * x + m[9] * y + m[10] * z + m[11]
		const depth = EYE_Z - wz
		if (depth < NEAR) return null
		const k = (EYE_Z / depth) * unit
		return [p.width / 2 + wx * k, p.height / 2 + wy * k]
	}

	const rgba = (c: p5.Color, alpha: number): string =>
		`rgba(${p.red(c) | 0},${p.green(c) | 0},${p.blue(c) | 0},${alpha / 255})`

	const dot = (m: Mat, weight: number, style: string): void => {
		const s = project(m, 0, 0, 0)
		if (!s) return
		ctx.fillStyle = style
		ctx.beginPath()
		ctx.arc(s[0], s[1], (weight * unit) / 2, 0, Math.PI * 2)
		ctx.fill()
	}

	const segment = (
		m: Mat,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
	): void => {
		const a = project(m, x1, y1, 0)
		const b = project(m, x2, y2, 0)
		if (!a || !b) return
		ctx.moveTo(a[0], a[1])
		ctx.lineTo(b[0], b[1])
	}

	const aro = (
		x: number,
		y: number,
		z: number,
		s: number,
		count: number,
		ringColor: string,
	): void => {
		const rad = s
		const tt = time * p.random(0.000002)
		const dz = p.cos(tt * 2000) * 20
		const desCol = 100
		let col = p.color(ringColor)
		ctx.lineCap = "round"
		for (let i = 0; i < count; i++) {
			if (p.random(1) < 0.05) continue
			const v = i / count
			const a = v * p.TWO_PI + tt
			const xx = x + p.cos(a) * rad
			const yy = y + p.sin(a) * rad
			col = getColor(p.noise(desCol + xx * detCol, desCol + yy * detCol) * 9)
			const ligth = p.lerpColor(p.color(rcol()), p.color(255), p.random(1))
			let dd = rad * (1 + p.cos(time * 0.001 + v * p.TWO_PI * 10) * 0.4) * 0.18
			let m = multiply(
				base,
				translation(
					xx,
					yy,
					p.cos(v * p.TWO_PI * 6 + time * 0.001) * rad * 0.02 + dz + z,
				),
			)
			m = multiply(m, rotationZ(a))
			dot(m, p.sqrt(rad) * 0.06, rgba(col, 240))

			ctx.lineWidth = 1.2 * unit
			const sub = 20
			for (let j = 0; j < sub; j++) {
				const velRot = time * 0.00001
				m = multiply(m, rotationY(time * 0.001 * velRot + v * p.TWO_PI * 2))
				m = multiply(m, rotationX(time * 0.001 * velRot + v * p.TWO_PI * 8))
				const gray = p.random(255)
				ctx.strokeStyle = `rgba(${gray | 0},${gray | 0},${gray | 0},${20 / 255})`
				ctx.beginPath()
				segment(m, 0, 0, dd, 0)
				ctx.stroke()
				ctx.strokeStyle = rgba(p.lerpColor(col, ligth, (j / sub) ** 1.6), 40)
				ctx.beginPath()
				segment(m, 0, 0, dd, 0)
				for (let k = 0; k < 8; k++) {
					const vv = k / 8
					const dx = p.lerp(0, dd, vv)
					const ddd = p.lerp(0, dd * 1.1, vv) * p.random(0.6, 1)
					segment(m, dx, 0, dx + ddd * vv, ddd)
					segment(m, dx, 0, dx + ddd * vv, -ddd)
				}
				ctx.stroke()
				m = multiply(m, translation(dd, 0, 0))
				dd *= 0.84
			}
			const oscStr = 1 + p.cos(tt + v * p.TWO_PI * 8) * 0.3
			dot(m, p.sqrt(rad) * 0.05 * oscStr, "rgba(255,255,255,0.784)")
		}
	}

	// Translucent cubes on a grid in the plane of the rings
	const boxes = (): void => {
		const div = p.int(p.random(5, 10))
		const siz = (SPACE * 3.8) / div
		const h = siz * 0.05
		const faces = [
			[0, 1, 2, 3],
			[1, 5, 6, 2],
			[5, 4, 7, 6],
			[4, 0, 3, 7],
			[4, 5, 1, 0],
			[3, 2, 6, 7],
		]
		for (let j = 0; j < div; j++) {
			for (let k = 0; k < div; k++) {
				const bx = p.map(k, 0, div, -siz, siz)
				const by = p.map(j, 0, div, -siz, siz)
				const m = multiply(base, translation(bx, by, 0))
				ctx.fillStyle = rgba(p.color(rcol()), 180)
				const corners: (number[] | null)[] = [
					[-h, -h, h],
					[h, -h, h],
					[h, h, h],
					[-h, h, h],
					[-h, -h, -h],
					[h, -h, -h],
					[h, h, -h],
					[-h, h, -h],
				].map(([cx, cy, cz]) => {
					const wx = m[0] * cx + m[1] * cy + m[2] * cz + m[3]
					const wy = m[4] * cx + m[5] * cy + m[6] * cz + m[7]
					const wz = m[8] * cx + m[9] * cy + m[10] * cz + m[11]
					const depth = EYE_Z - wz
					if (depth < NEAR) return null
					const f = (EYE_Z / depth) * unit
					return [p.width / 2 + wx * f, p.height / 2 + wy * f]
				})
				for (const face of faces) {
					const pts = face.map((index) => corners[index])
					if (pts.some((pt) => pt === null)) continue
					ctx.beginPath()
					pts.forEach((pt, index) => {
						if (!pt) return
						if (index === 0) ctx.moveTo(pt[0], pt[1])
						else ctx.lineTo(pt[0], pt[1])
					})
					ctx.closePath()
					ctx.fill()
				}
			}
		}
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[Math.floor(v) % colors.length])
		const c2 = p.color(colors[Math.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, (v % 1) ** 0.6)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "casitarbol",
	})
}

new p5(sketch)
