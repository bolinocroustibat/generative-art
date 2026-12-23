import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const TOTAL = 10000000
const CHUNK = 400000

// Ten million random points in a rotated cube, kept where 3D simplex noise is low and added
// together (blendMode(ADD)). Drawing millions of WEBGL points is too slow, so the points go
// through Processing's default perspective camera by hand and are summed into a pixel buffer,
// over several frames. Without the depth buffer, hidden points add up too.
const sketch = (p: p5) => {
	let seed: number
	let palette: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let sum: Float32Array = new Float32Array(0)
	let image: ImageData | null = null
	let done = 0
	let state: {
		m: number[]
		des: number
		det: number
		desc: number
		detc: number
		size: number
		eye: number
		scale: number
		block: number
	} | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		palette = colors.map((hex) => {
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
		const dw = p.width * density
		const dh = p.height * density
		sum = new Float32Array(dw * dh * 3)
		image = ctx.createImageData(dw, dh)

		// The original was 960 x 960: world units follow the short side
		const unit = p.min(p.width, p.height) / 960
		const rx = p.random(p.TAU)
		const ry = p.random(p.TAU)
		const rz = p.random(p.TAU)
		const des = p.random(1000)
		const det = p.random(0.006, 0.008) * 0.5
		const desc = p.random(1000)
		const detc = p.random(0.006, 0.008) * 0.3

		// rotateX, then rotateY, then rotateZ: the point goes through Rz, Ry, then Rx
		const cx = Math.cos(rx)
		const sx = Math.sin(rx)
		const cy = Math.cos(ry)
		const sy = Math.sin(ry)
		const cz = Math.cos(rz)
		const sz = Math.sin(rz)
		const rotX = [1, 0, 0, 0, cx, -sx, 0, sx, cx]
		const rotY = [cy, 0, sy, 0, 1, 0, -sy, 0, cy]
		const rotZ = [cz, -sz, 0, sz, cz, 0, 0, 0, 1]
		const m = multiply(multiply(rotX, rotY), rotZ)

		state = {
			m,
			des,
			det,
			desc,
			detc,
			size: 540,
			// Processing's default camera: eye at (height / 2) / tan(PI / 6) from the center
			eye: p.height / unit / 2 / Math.tan(Math.PI / 6),
			scale: unit * density,
			block: Math.max(1, Math.round(unit * density)),
		}
		done = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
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

	p.draw = (): void => {
		if (!state || !image) return
		const { m, des, det, desc, detc, size, eye, scale, block } = state
		const density = p.pixelDensity()
		const dw = p.width * density
		const dh = p.height * density
		const halfW = (p.width / (scale / density)) * 0.5
		const halfH = (p.height / (scale / density)) * 0.5
		const near = eye / 10
		const gain = 80 / 255
		const n = palette.length

		const end = Math.min(TOTAL, done + CHUNK)
		for (let i = done; i < end; i++) {
			const x = p.random(-size, size)
			const y = p.random(-size, size)
			const z = p.random(-size, size)
			if (simplexNoise(des + x * det, des + y * det, des + z * det) >= 0.01) {
				continue
			}
			const wx = m[0] * x + m[1] * y + m[2] * z
			const wy = m[3] * x + m[4] * y + m[5] * z
			const wz = m[6] * x + m[7] * y + m[8] * z
			const depth = eye - wz
			if (depth < near) continue
			const sxv = halfW + (wx * eye) / depth
			const syv = halfH + (wy * eye) / depth
			const px = Math.floor(sxv * scale - block / 2)
			const py = Math.floor(syv * scale - block / 2)
			if (px < -block || py < -block || px >= dw || py >= dh) continue

			// getColor: the noise wraps around the palette
			const v =
				Math.abs(
					simplexNoise(desc + x * detc, desc + y * detc, desc + z * detc),
				) % 1
			const f = v * n
			const c1 = palette[Math.floor(f) % n]
			const c2 = palette[(Math.floor(f) + 1) % n]
			const t = f % 1
			const r = (c1[0] + (c2[0] - c1[0]) * t) * gain
			const g = (c1[1] + (c2[1] - c1[1]) * t) * gain
			const b = (c1[2] + (c2[2] - c1[2]) * t) * gain

			for (let by = Math.max(0, py); by < Math.min(dh, py + block); by++) {
				for (let bx = Math.max(0, px); bx < Math.min(dw, px + block); bx++) {
					const k = (by * dw + bx) * 3
					sum[k] += r
					sum[k + 1] += g
					sum[k + 2] += b
				}
			}
		}
		done = end

		const data = image.data
		for (let i = 0, j = 0; i < sum.length; i += 3, j += 4) {
			data[j] = sum[i]
			data[j + 1] = sum[i + 1]
			data[j + 2] = sum[i + 2]
			data[j + 3] = 255
		}
		ctx.putImageData(image, 0, 0)

		if (done >= TOTAL) {
			state = null
			ctx.canvas.dataset.done = "true"
			p.noLoop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "sandi",
	})
}

new p5(sketch)
