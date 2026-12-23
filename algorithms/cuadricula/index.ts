import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 920 x 920
const DESIGN_SIZE = 920

type RGB = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: RGB[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		palette = colors.map((hex) => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (v: number): RGB => {
		const value = Math.abs(v) % palette.length
		const c1 = palette[Math.floor(value) % palette.length]
		const c2 = palette[Math.floor(value + 1) % palette.length]
		const t = value % 1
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
		p.push()
		// Processing's top-left origin under the default perspective camera
		p.translate(-p.width / 2, -p.height / 2)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		p.scale(unit)
		const width = p.width / unit

		const rh = p.floor(p.random(2, 100))
		const rw = p.floor(p.random(2, 200))
		const det = p.random(0.005)
		p.random(100)

		// Cells as wide as the canvas allows, rows sized from the width too (as in the original)
		const dw = width / rw
		const dh = width / rh
		const hh = dw * 2.0

		// Rows of quads, each lifted toward the camera by noise and stepping along the palette
		p.stroke(0, 90)
		p.beginShape(p.QUADS)
		for (let j = 0; j < rh; j++) {
			const ic = p.random(colors.length)
			const dc = 3 + p.random(0.02)
			for (let i = 0; i < rw; i++) {
				const x1 = i * dw
				const y1 = j * dh
				const x2 = (i + 1) * dw
				const y2 = (j + 1) * dh
				const [r, g, b] = getColor(dc * i + ic)
				p.fill(r, g, b)
				p.vertex(x1, y1, p.noise(x1 * det, y1 * det) * hh)
				p.vertex(x2, y1, p.noise(x2 * det, y1 * det) * hh)
				p.vertex(x2, y2, p.noise(x2 * det, y2 * det) * hh)
				p.vertex(x1, y2, p.noise(x1 * det, y2 * det) * hh)
			}
		}
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cuadricula",
	})
}

new p5(sketch)
