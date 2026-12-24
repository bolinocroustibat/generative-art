import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 px square
const BASE = 960
// Time spent drawing per frame, in milliseconds
const FRAME_BUDGET = 40

type Box = { x: number; y: number; z: number; w: number; h: number; d: number }
type Vec3 = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let job: Generator<void> | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// Millions of hairlines raster much faster on a CPU-backed context
		const element = document.createElement("canvas")
		element.getContext("2d", { willReadFrequently: true })
		p.createCanvas(dimensions.width, dimensions.height, p.P2D, element)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// The boxes are drawn over several frames; the random state carries over between them
	p.draw = (): void => {
		if (!job) return
		const start = performance.now()
		let finished = false
		while (performance.now() - start < FRAME_BUDGET) {
			if (job.next().done) {
				finished = true
				break
			}
		}
		if (finished) {
			job = null
			p.noLoop()
			ctx.canvas.dataset.done = "true"
		}
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)
		job = paint()
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	function* paint(): Generator<void> {
		// Work in the original pixel units, with the canvas height fixed at 960
		const unit = p.height / BASE
		const W = p.width / unit
		const H = BASE

		// Processing keeps its default camera and only narrows the field of view
		const fov = p.PI / p.random(3, 5)
		const focal = H / 2 / p.tan(fov / 2)
		const near = focal / 10
		const eyeZ = H / 2 / p.tan(p.PI / 6)

		// translate(W / 2, H * 0.55, -500), rotateX(HALF_PI), rotateY, rotateZ, scale(0.6)
		const ry = p.random(-0.1, 0.1)
		const rz = p.random(-0.1, 0.1)
		const rotation = multiply(
			multiply(rotX(p.HALF_PI), rotY(ry)),
			rotZ(rz),
		).map((v) => v * 0.6)
		const origin: Vec3 = [W * 0.5, H * 0.55, -500]

		const toCamera = (x: number, y: number, z: number): Vec3 => {
			const r = rotation
			const wx = origin[0] + r[0] * x + r[1] * y + r[2] * z
			const wy = origin[1] + r[3] * x + r[4] * y + r[5] * z
			const wz = origin[2] + r[6] * x + r[7] * y + r[8] * z
			return [wx - W / 2, wy - H / 2, eyeZ - wz]
		}

		// Projects a segment, clipped at the near plane, into the current path
		const segment = (a: Vec3, b: Vec3): void => {
			let [ax, ay, ad] = a
			let [bx, by, bd] = b
			if (ad < near && bd < near) return
			if (ad < near) {
				const t = (near - ad) / (bd - ad)
				ax += (bx - ax) * t
				ay += (by - ay) * t
				ad = near
			} else if (bd < near) {
				const t = (near - bd) / (ad - bd)
				bx += (ax - bx) * t
				by += (ay - by) * t
				bd = near
			}
			const sa = (focal / ad) * unit
			const sb = (focal / bd) * unit
			ctx.moveTo(p.width / 2 + ax * sa, p.height / 2 + ay * sa)
			ctx.lineTo(p.width / 2 + bx * sb, p.height / 2 + by * sb)
		}

		const boxes: Box[] = [{ x: 0, y: 0, z: 0, w: W * 3, h: H * 3, d: W * 1.5 }]
		const subs = p.floor(p.random(400))
		for (let l = 0; l < subs; l++) {
			const ind = p.floor(p.random(boxes.length * p.random(1)))
			const b = boxes[ind]
			let w1 = p.random(0.3, 0.7)
			let w2 = 1 - w1
			let h1 = p.random(0.3, 0.7)
			let h2 = 1 - h1
			let d1 = p.random(0.3, 0.7)
			let d2 = 1 - d1
			const { w, h, d } = b
			w1 *= w
			w2 *= w
			h1 *= h
			h2 *= h
			d1 *= d
			d2 *= d
			const xa = b.x - w * 0.5 + w1 * 0.5
			const xb = b.x + w * 0.5 - w2 * 0.5
			const ya = b.y - h * 0.5 + h1 * 0.5
			const yb = b.y + h * 0.5 - h2 * 0.5
			const za = b.z - d * 0.5 + d1 * 0.5
			const zb = b.z + d * 0.5 - d2 * 0.5
			boxes.push({ x: xa, y: ya, z: za, w: w1, h: h1, d: d1 })
			boxes.push({ x: xb, y: ya, z: za, w: w2, h: h1, d: d1 })
			boxes.push({ x: xa, y: yb, z: za, w: w1, h: h2, d: d1 })
			boxes.push({ x: xb, y: yb, z: za, w: w2, h: h2, d: d1 })
			boxes.push({ x: xa, y: ya, z: zb, w: w1, h: h1, d: d2 })
			boxes.push({ x: xb, y: ya, z: zb, w: w2, h: h1, d: d2 })
			boxes.push({ x: xa, y: yb, z: zb, w: w1, h: h2, d: d2 })
			boxes.push({ x: xb, y: yb, z: zb, w: w2, h: h2, d: d2 })
			boxes.splice(ind, 1)
		}

		// Processing draws 0.2 px strokes
		ctx.lineWidth = 0.2 * unit
		ctx.lineCap = "round"

		const modulo1 = (o: Box, col: p5.Color, alpha: number): void => {
			const mw = o.w * 0.5
			const mh = o.h * 0.5
			const md = o.d * 0.5
			const line = (
				x1: number,
				y1: number,
				z1: number,
				x2: number,
				y2: number,
				z2: number,
			): void => {
				segment(
					toCamera(o.x + x1, o.y + y1, o.z + z1),
					toCamera(o.x + x2, o.y + y2, o.z + z2),
				)
			}
			ctx.strokeStyle = `rgba(${p.red(col)},${p.green(col)},${p.blue(col)},${alpha / 255})`
			ctx.beginPath()
			const cc = 100
			for (let i = 0; i < cc; i++) {
				const v = p.map(i, 0, cc - 1, -1, 1)
				if (p.random(1) < 0.5) line(mw * v, -mh, -md, mw * v, mh, md)
				if (p.random(1) < 0.5) line(mw * v, mh, -md, mw * v, -mh, md)
				if (p.random(1) < 0.5) line(mw * v, mh, md, mw * v, mh, -md)
				if (p.random(1) < 0.5) line(mw * v, -mh, md, mw * v, -mh, -md)
				if (p.random(1) < 0.5) line(mw * v, -mh, -md, mw * v, mh, md)
				if (p.random(1) < 0.5) line(mw * v, mh, -md, mw * v, -mh, md)
				if (p.random(1) < 0.5) line(mw, mh * v, md, mw, mh * v, -md)
				if (p.random(1) < 0.5) line(mw, -mh * v, md, mw, -mh * v, -md)
				if (p.random(1) < 0.5) line(-mw, mh * v, -md, mw, mh * v, -md)
				if (p.random(1) < 0.5) line(-mw, -mh * v, md, mw, -mh * v, md)
			}
			ctx.stroke()
		}

		for (let l = 0; l < boxes.length; l++) {
			const o = boxes[l]
			modulo1(o, rcol(), p.random(100, 160))
			modulo1(o, rcol(), p.random(160))
			modulo1(o, rcol(), p.random(160))
			if (l % 20 === 0) yield
		}
	}

	// Row-major 3 x 3 rotation matrices, as Processing's rotateX/Y/Z
	const rotX = (a: number): number[] => {
		const c = Math.cos(a)
		const s = Math.sin(a)
		return [1, 0, 0, 0, c, -s, 0, s, c]
	}
	const rotY = (a: number): number[] => {
		const c = Math.cos(a)
		const s = Math.sin(a)
		return [c, 0, s, 0, 1, 0, -s, 0, c]
	}
	const rotZ = (a: number): number[] => {
		const c = Math.cos(a)
		const s = Math.sin(a)
		return [c, -s, 0, s, c, 0, 0, 0, 1]
	}
	const multiply = (a: number[], b: number[]): number[] => {
		const out: number[] = []
		for (let r = 0; r < 3; r++) {
			for (let c = 0; c < 3; c++) {
				out.push(
					a[r * 3] * b[c] + a[r * 3 + 1] * b[3 + c] + a[r * 3 + 2] * b[6 + c],
				)
			}
		}
		return out
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "galpon",
	})
}

new p5(sketch)
