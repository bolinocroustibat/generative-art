import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	multiplyMat4,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import {
	hexToRgb,
	PointBatch,
	scaleMat4,
	translateMat4,
} from "../../helpers/pointBatch.ts"
import { fbm, ridgedMF } from "./fbm.ts"

type Spot = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: [number, number, number][] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = (await getColorPalette()).map(hexToRgb)
		seed = p.floor(p.random(999999))
		generate()
	}

	// Palette as a continuous gradient, eased toward each next color
	const getColor = (value: number): [number, number, number] => {
		const v = Math.abs(value) % colors.length
		const c1 = colors[Math.floor(v) % colors.length]
		const c2 = colors[Math.floor(v + 1) % colors.length]
		const t = (v % 1) ** 0.5
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		// Drawn in a 960 px space (along the short side), scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit
		const matrix = multiplyMat4(
			translateMat4(-1, 1, 0),
			scaleMat4(2 / width, -2 / height, 1),
		)
		const gl = p.drawingContext
		if (
			!(
				gl instanceof WebGLRenderingContext ||
				gl instanceof WebGL2RenderingContext
			)
		)
			return
		const batch = new PointBatch(gl, matrix, "add")
		const pointSize = Math.max(1, unit * p.pixelDensity())

		const det1 = p.random(0.002, 0.003) * 1.8
		const det2 = p.random(0.002, 0.003) * 0.6

		const spots: Spot[] = []
		for (let i = 0; i < 2000; i++) {
			const x = p.random(width)
			const y = p.random(height)
			let noi =
				p.pow(simplexNoise(x * det1, y * det1, seed * 0.01) * 0.5 + 0.5, 1.9) *
				p.random(0.8, 1)
			noi = p.cos(noi * p.TWO_PI * 4)
			noi = p.abs(noi) % 1
			const noi2 =
				p.pow(simplexNoise(x * det2, y * det2, seed * 0.01) * 0.5 + 0.5, 1.6) *
				p.random(0.8, 1)
			const s =
				width * p.pow(p.map(p.pow(noi * noi2, 1.2), 0, 1, 0.01, 0.2), 1.3)

			let add = true
			for (const o of spots) {
				if (p.dist(x, y, o.x, o.y) < (s + o.s) * 0.1) {
					add = false
					break
				}
			}
			if (add) spots.push({ x, y, s })
		}

		const detRotX = p.random(0.002, 0.003) * 0.2
		p.random(0.002, 0.003)
		const detCol = p.random(0.005, 0.01) * 0.06
		p.random(0.005, 0.01)
		const detAng = p.random(0.005, 0.01) * 0.4

		// Fast seeded generator for the millions of dots
		let state = p.floor(p.random(2 ** 31))
		const rand = (): number => {
			state = (state + 0x6d2b79f5) | 0
			let t = Math.imul(state ^ (state >>> 15), 1 | state)
			t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
			return ((t ^ (t >>> 14)) >>> 0) / 4294967296
		}

		for (const spot of spots) {
			const ncol =
				Math.sqrt(spot.s) * 0.3 +
				ridgedMF(seed + spot.x * detCol, spot.y * detCol) * colors.length

			const ang = fbm(spot.x * detAng, spot.y * detAng) * p.TWO_PI * 3
			const xx = spot.x + Math.cos(ang) * spot.s * 0.05
			const yy = spot.y + Math.sin(ang) * spot.s * 0.05
			const rot = fbm(spot.x * detRotX, spot.y * detRotX) * p.TWO_PI * 3
			const cr = Math.cos(rot)
			const sr = Math.sin(rot)

			const ss = spot.s * 16
			const count = Math.sqrt(ss) * 220
			for (let k = 0; k < count; k++) {
				const [r, g, b] = getColor(ncol * 3 + rand() * rand())
				const low = Math.sqrt(rand())
				const radius = ss * 0.5 * (low + (1 - low) * rand())
				const a = rand() * p.TWO_PI
				const lx = Math.cos(a) * radius
				const ly = Math.sin(a) * radius
				const alpha = (90 + rand() * 40) * 0.2
				batch.add(
					xx + lx * cr - ly * sr,
					yy + lx * sr + ly * cr,
					0,
					pointSize,
					r,
					g,
					b,
					alpha,
				)
			}
		}
		batch.flush()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pluma",
	})
}

new p5(sketch)
