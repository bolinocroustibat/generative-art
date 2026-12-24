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
	perspectiveMat4,
	rotateXMat4,
	rotateYMat4,
	scaleMat4,
	translateMat4,
} from "../../helpers/pointBatch.ts"

type Box = { x: number; y: number; z: number; w: number; h: number; d: number }

// Settings that tell this piece from its sibling
const SUBDIVISIONS = 12
const COLOR_SPREAD = 0.5
const WEIGHT = 4
const WEIGHT_SCALE = 0.9
const THRESHOLD = 0.3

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

		// Drawn in a 960 px space (along the canvas height)
		const height = 960
		const width = height
		const fov = p.PI / p.random(2.2, 2.6)
		const eyeZ = height / 2 / Math.tan(p.PI / 6)
		const cameraZ = height / 2 / Math.tan(fov / 2)
		const projection = perspectiveMat4(
			fov,
			p.width / p.height,
			cameraZ / 10,
			cameraZ * 10,
		)

		const ss = width + 600
		let model = multiplyMat4(
			rotateXMat4(p.HALF_PI * p.random(4)),
			rotateYMat4(p.HALF_PI * p.random(4)),
		)
		model = multiplyMat4(model, translateMat4(-ss * 0.5, -ss * 0.5, -ss * 0.5))
		const view = multiplyMat4(scaleMat4(1, -1, 1), translateMat4(0, 0, -eyeZ))
		const matrix = multiplyMat4(projection, multiplyMat4(view, model))

		p.background(240)
		const gl = p.drawingContext
		if (
			!(
				gl instanceof WebGLRenderingContext ||
				gl instanceof WebGL2RenderingContext
			)
		)
			return
		const batch = new PointBatch(gl, matrix, "darkest")
		const pixel = (p.height / height) * p.pixelDensity()

		const boxes: Box[] = [{ x: 0, y: 0, z: 0, w: ss, h: ss, d: ss }]
		for (let c = 0; c < SUBDIVISIONS; c++) {
			let ind = p.floor(
				p.random(boxes.length * 0.2, boxes.length * p.random(1)) * 0.1,
			)
			if (p.random(1) < 0.8 + p.pow(c / SUBDIVISIONS, 0.4) * 0.8) ind = c
			const b = boxes[ind]
			const mw = b.w * 0.5
			const mh = b.h * 0.5
			const md = b.d * 0.5
			for (const dz of [0, md]) {
				boxes.push({ x: b.x, y: b.y, z: b.z + dz, w: mw, h: mh, d: md })
				boxes.push({ x: b.x + mw, y: b.y, z: b.z + dz, w: mw, h: mh, d: md })
				boxes.push({
					x: b.x + mw,
					y: b.y + mh,
					z: b.z + dz,
					w: mw,
					h: mh,
					d: md,
				})
				boxes.push({ x: b.x, y: b.y + mh, z: b.z + dz, w: mw, h: mh, d: md })
			}
			boxes.splice(ind, 1)

			const sep = p.floor(p.random(3, 10) * 2)
			const det = p.random(0.012, 0.002) * p.random(0.4, 1) * 0.1
			const des = p.random(1000)
			const ic = p.random(colors.length)
			const dc = p.random(6, 8) * COLOR_SPREAD
			const str = p.random(1, 5) * WEIGHT
			p.random(colors.length)

			for (let k = 0; k < b.d; k += sep) {
				for (let j = 0; j < b.h; j += sep) {
					for (let i = 0; i < b.w; i += sep) {
						const noi = simplexNoise(
							des + i * det,
							des + j * det,
							des + k * det,
						)
						if (noi >= THRESHOLD) continue
						// A negative weight still draws a point of that size
						const weight = Math.abs(str * (noi + 0.4) * WEIGHT_SCALE)
						if (weight === 0) continue
						const [r, g, bl] = getColor(ic + dc * noi)
						batch.add(b.x + i, b.y + j, b.z + k, weight * pixel, r, g, bl, 250)
					}
				}
			}
		}
		batch.flush()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "plaplo",
	})
}

new p5(sketch)
