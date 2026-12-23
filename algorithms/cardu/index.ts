import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Vec3 = [number, number, number]
type Mat3 = [Vec3, Vec3, Vec3]

type Noise = { det: number; des: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// 200,000 tiny discs in a P3D scene: they are projected by hand with Processing's
		// default perspective camera and drawn additively on a 2D canvas
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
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
		const density = p.pixelDensity()

		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.globalCompositeOperation = "source-over"
		ctx.fillStyle = "#010101"
		ctx.fillRect(0, 0, p.width * density, p.height * density)

		const rotation = multiply(
			multiply(rotX(p.random(p.TAU)), rotY(p.random(p.TAU))),
			rotZ(p.random(p.TAU)),
		)

		const nrotx = makeNoise()
		const nroty = makeNoise()
		const nrotz = makeNoise()
		const nsize = makeNoise()
		const ncol = makeNoise()

		// The Processing sketch was 960 x 960, seen by the default camera
		const span = p.min(p.width, p.height)
		const k = span / 960
		const eye = (span * 0.5) / p.tan(p.PI / 6)
		const near = eye / 10
		const cx = p.width * 0.5
		const cy = p.height * 0.5

		ctx.globalCompositeOperation = "lighter"
		for (let i = 0; i < 200000; i++) {
			const x = p.random(-480, 480)
			const y = p.random(-480, 480)
			const z = p.random(-480, 480)
			const s = Math.abs(get(nsize, x, y, z) * 5) * k
			const angle =
				(get(nrotx, x, y, z) + get(nroty, x, y, z) + get(nrotz, x, y, z)) *
				p.TAU
			const col = getColor(get(ncol, x, y, z))
			if (s <= 0) continue

			const pos = apply(rotation, [x * k, y * k, z * k])
			const depth = eye - pos[2]
			if (depth < near) continue
			const f = eye / depth

			// The disc lies in its local XY plane, turned around X
			const ex = apply(rotation, [1, 0, 0])
			const ey = apply(rotation, [0, Math.cos(angle), Math.sin(angle)])
			const r = s * 0.5 * f
			const ax = (ex[0] + (pos[0] * ex[2]) / depth) * r
			const ay = (ex[1] + (pos[1] * ex[2]) / depth) * r
			const bx = (ey[0] + (pos[0] * ey[2]) / depth) * r
			const by = (ey[1] + (pos[1] * ey[2]) / depth) * r

			ctx.setTransform(
				ax * density,
				ay * density,
				bx * density,
				by * density,
				(cx + pos[0] * f) * density,
				(cy + pos[1] * f) * density,
			)
			ctx.fillStyle = `rgba(${col[0]},${col[1]},${col[2]},${180 / 255})`
			ctx.beginPath()
			ctx.arc(0, 0, 1, 0, p.TAU)
			ctx.fill()
		}
		ctx.restore()
	}

	const makeNoise = (): Noise => {
		const det = p.random(0.001)
		const des = p.random(1000)
		return { det, des }
	}

	const get = (n: Noise, x: number, y: number, z: number): number => {
		return simplexNoise(n.des + x * n.det, n.des + y * n.det, n.des + z * n.det)
	}

	const rotX = (a: number): Mat3 => {
		const c = Math.cos(a)
		const s = Math.sin(a)
		return [
			[1, 0, 0],
			[0, c, -s],
			[0, s, c],
		]
	}

	const rotY = (a: number): Mat3 => {
		const c = Math.cos(a)
		const s = Math.sin(a)
		return [
			[c, 0, s],
			[0, 1, 0],
			[-s, 0, c],
		]
	}

	const rotZ = (a: number): Mat3 => {
		const c = Math.cos(a)
		const s = Math.sin(a)
		return [
			[c, -s, 0],
			[s, c, 0],
			[0, 0, 1],
		]
	}

	const multiply = (a: Mat3, b: Mat3): Mat3 => {
		const row = (i: number): Vec3 => [
			a[i][0] * b[0][0] + a[i][1] * b[1][0] + a[i][2] * b[2][0],
			a[i][0] * b[0][1] + a[i][1] * b[1][1] + a[i][2] * b[2][1],
			a[i][0] * b[0][2] + a[i][1] * b[1][2] + a[i][2] * b[2][2],
		]
		return [row(0), row(1), row(2)]
	}

	const apply = (m: Mat3, v: Vec3): Vec3 => [
		m[0][0] * v[0] + m[0][1] * v[1] + m[0][2] * v[2],
		m[1][0] * v[0] + m[1][1] * v[1] + m[1][2] * v[2],
		m[2][0] * v[0] + m[2][1] * v[1] + m[2][2] * v[2],
	]

	const getColor = (value: number): Rgb => {
		const v = Math.abs(value) % 1
		const n = rgbColors.length
		const ind1 = p.floor(v * n) % n
		const ind2 = (ind1 + 1) % n
		const t = (v * n) % 1
		const c1 = rgbColors[ind1]
		const c2 = rgbColors[ind2]
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cardu",
	})
}

new p5(sketch)
