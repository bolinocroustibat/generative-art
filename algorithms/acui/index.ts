import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// The original drew 10 million random points with point() in P3D under blendMode(ADD).
// That many immediate-mode points is far too slow in p5, so the points are projected with
// Processing's default perspective camera and added into the pixel buffer by hand, with a
// depth test like P3D's.
const SAMPLES = 10000000
const POINT_ALPHA = 130 / 255

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const rx = p.random(p.TAU)
		const ry = p.random(p.TAU)
		const rz = p.random(p.TAU)

		const des = p.random(1000)
		const det = p.random(0.006, 0.008) * 0.5
		const desc = p.random(1000)
		const detc = p.random(0.006, 0.008) * 0.3

		// The original volume is 1080 px wide on a 960 px canvas.
		const unit = p.min(p.width, p.height) / 960
		const size = 540
		const eyeZ = 960 / 2 / Math.tan(Math.PI / 6)
		const near = eyeZ / 10

		// Rotation matrix for rotateX(rx) rotateY(ry) rotateZ(rz).
		const [cx, sx] = [Math.cos(rx), Math.sin(rx)]
		const [cy, sy] = [Math.cos(ry), Math.sin(ry)]
		const [cz, sz] = [Math.cos(rz), Math.sin(rz)]
		const m00 = cy * cz
		const m01 = -cy * sz
		const m02 = sy
		const m10 = sx * sy * cz + cx * sz
		const m11 = -sx * sy * sz + cx * cz
		const m12 = -sx * cy
		const m20 = -cx * sy * cz + sx * sz
		const m21 = cx * sy * sz + sx * cz
		const m22 = cx * cy

		const palette: Rgb[] = colors.map((hex) => {
			const color = p.color(hex)
			return [p.red(color), p.green(color), p.blue(color)]
		})

		const density = p.pixelDensity()
		const bufferWidth = Math.floor(p.width * density)
		const bufferHeight = Math.floor(p.height * density)
		const dot = Math.max(1, Math.round(density))
		const light = new Float32Array(bufferWidth * bufferHeight * 3)
		const depth = new Float32Array(bufferWidth * bufferHeight).fill(
			Number.NEGATIVE_INFINITY,
		)
		const halfWidth = (p.width / 2) * density
		const halfHeight = (p.height / 2) * density
		const scale = unit * density

		for (let i = 0; i < SAMPLES; i++) {
			const x = p.random(-size, size)
			const y = p.random(-size, size)
			const z = p.random(-size, size)
			if (simplexNoise(des + x * det, des + y * det, des + z * det) >= 0.001) {
				continue
			}

			const wx = m00 * x + m01 * y + m02 * z
			const wy = m10 * x + m11 * y + m12 * z
			const wz = m20 * x + m21 * y + m22 * z
			const distance = eyeZ - wz
			if (distance < near) continue
			const k = (eyeZ / distance) * scale
			const px = Math.floor(halfWidth + wx * k - dot * 0.5)
			const py = Math.floor(halfHeight + wy * k - dot * 0.5)
			if (
				px + dot <= 0 ||
				py + dot <= 0 ||
				px >= bufferWidth ||
				py >= bufferHeight
			) {
				continue
			}

			const [r, g, b] = getColor(
				palette,
				simplexNoise(desc + x * detc, desc + y * detc, desc + z * detc),
			)
			for (let dy = 0; dy < dot; dy++) {
				const row = py + dy
				if (row < 0 || row >= bufferHeight) continue
				for (let dx = 0; dx < dot; dx++) {
					const column = px + dx
					if (column < 0 || column >= bufferWidth) continue
					const index = row * bufferWidth + column
					if (wz < depth[index]) continue
					depth[index] = wz
					light[index * 3] += r * POINT_ALPHA
					light[index * 3 + 1] += g * POINT_ALPHA
					light[index * 3 + 2] += b * POINT_ALPHA
				}
			}
		}

		p.loadPixels()
		const pixels = p.pixels
		for (let index = 0; index < bufferWidth * bufferHeight; index++) {
			pixels[index * 4] = light[index * 3]
			pixels[index * 4 + 1] = light[index * 3 + 1]
			pixels[index * 4 + 2] = light[index * 3 + 2]
			pixels[index * 4 + 3] = 255
		}
		p.updatePixels()
	}

	const getColor = (palette: Rgb[], value: number): Rgb => {
		const v = Math.abs(value) % 1
		const ind1 = Math.floor(v * palette.length)
		const ind2 = (ind1 + 1) % palette.length
		const t = (v * palette.length) % 1
		const c1 = palette[ind1]
		const c2 = palette[ind2]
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
		algorithmName: "acui",
	})
}

new p5(sketch)
