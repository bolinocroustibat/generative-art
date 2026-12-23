import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		const palette = await getColorPalette()
		colors = palette.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(99999999))
		generate()
	}

	// Interpolated palette color, like the original getColor(v)
	const getColor = (value: number): Rgb => {
		const n = colors.length
		const v = ((value % n) + n) % n
		const c1 = colors[p.floor(v % n)]
		const c2 = colors[p.floor((v + 1) % n)]
		const m = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * m,
			c1[1] + (c2[1] - c1[1]) * m,
			c1[2] + (c2[2] - c1[2]) * m,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const v1 = p.random(0.2) * p.random(1)
		const v2 = p.random(1) * p.random(1)

		const d11 = p.random(-v1, v1)
		const d12 = p.random(-v1, v1)
		const d13 = p.random(-v2, v2)
		const d14 = p.random(-v2, v2)

		const d21 = p.random(-v1, v1)
		const d22 = p.random(-v1, v1)
		const d23 = p.random(-v2, v2)
		const d24 = p.random(-v2, v2)

		const i1 = p.random(100)
		const i2 = p.random(100)
		const i3 = p.random(100)
		const i4 = p.random(100)

		const det = p.random(0.01) * p.random(1)
		const des = p.random(1000)
		const cc = p.random(3) * p.random(1)
		const ic = p.random(colors.length)

		// The original set() every pixel of a 960 x 960 canvas: work in those
		// units on every device pixel of any canvas
		const density = p.pixelDensity()
		const unit = p.min(p.width, p.height) / 960
		const step = 1 / (density * unit)
		const pw = p.width * density
		const ph = p.height * density
		p.loadPixels()
		const pixels = p.pixels
		for (let py = 0; py < ph; py++) {
			const j = py * step
			for (let px = 0; px < pw; px++) {
				const i = px * step
				const val = p.noise(des + i * det, des + j * det)
				const d1 = d11 + (d21 - d11) * val
				const d2 = d12 + (d22 - d12) * val
				const d3 = d13 + (d23 - d13) * val
				const d4 = d14 + (d24 - d14) * val
				const xx = Math.cos(i1 + i * d1) + Math.cos(i3 + i * d3)
				const yy = Math.sin(i2 + j * d2) + Math.cos(i4 + i * d4)
				const col = (xx * yy + 1) * 0.5
				const c = getColor(ic + col * colors.length * cc)
				const index = (py * pw + px) * 4
				pixels[index] = c[0]
				pixels[index + 1] = c[1]
				pixels[index + 2] = c[2]
				pixels[index + 3] = 255
			}
		}
		p.updatePixels()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
			generate()
		},
		algorithmName: "aci2",
	})
}

new p5(sketch)
