import p5 from "p5"
import { BoxBatch, drawBoxes, type Rgba } from "../../helpers/boxRenderer.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// A 100 x 100 x 100 lattice of faint boxes sized by 3D noise, added on top of each other
const sketch = (p: p5) => {
	let seed: number
	let colors: Rgba[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const palette = await getColorPalette()
		colors = palette.map((hex) => {
			const c = p.color(hex)
			return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255, 1]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (value: number, alpha: number): Rgba => {
		const v = Math.abs(value) % colors.length
		const c1 = colors[Math.floor(v) % colors.length]
		const c2 = colors[Math.floor(v + 1) % colors.length]
		const t = (v % 1) ** 0.8
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
			alpha,
		]
	}

	// The batch is drawn with additive blending: source times alpha, plus what is there
	const drawAdditive = (batch: BoxBatch): void => {
		const gl = p.drawingContext as WebGL2RenderingContext
		const blendFuncSeparate = gl.blendFuncSeparate
		gl.blendFuncSeparate = (): void => {
			blendFuncSeparate.call(gl, gl.SRC_ALPHA, gl.ONE, gl.ONE, gl.ONE)
		}
		try {
			drawBoxes(p, batch)
		} finally {
			gl.blendFuncSeparate = blendFuncSeparate
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		// Drawn in a 960 x 960 space, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const batch = new BoxBatch({
			width: p.width / unit,
			height: p.height / unit,
			translateZ: 0,
			rotateX: -p.PI / 6,
			rotateY: p.PI / 3,
			ambient: 1,
			diffuse: 0,
			lightDirection: [0, 0, -1],
		})

		const size = 600
		const cc = 100
		const ss = size / cc
		const dd = ss * (-0.5 + cc * 0.5)
		const det = p.random(0.0016, 0.002) * p.random(1)
		const des = p.random(1000)
		const dc = p.random(4)
		const detCol = p.random(0.001)
		for (let k = 0; k < cc; k++) {
			for (let j = 0; j < cc; j++) {
				for (let i = 0; i < cc; i++) {
					const x = -dd + i * ss
					const y = -dd + j * ss
					const z = -dd + k * ss
					const raw = simplexNoise(des + x * det, y * det, z * det)
					// A negative noise value has no real power: those cells stay empty
					if (raw < 0) continue
					const noi = p.constrain(raw ** 1.2 * 5.2 - 0.6, 0, 1)
					if (noi <= 0) continue
					const desCol = p.noise(x * detCol, y * detCol, z * detCol)
					const color = getColor(
						noi * 3 + dc + desCol * 15,
						p.random(16, 19) / 255,
					)
					const s = ss * noi
					batch.fill(x, y, z, s, s, s, color)
				}
			}
		}

		drawAdditive(batch)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gemss",
	})
}

new p5(sketch)
