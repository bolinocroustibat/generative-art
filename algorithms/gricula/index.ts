import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// Rows of quads folding from a fan on each side toward the canvas's center line
const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		const colors = await getColorPalette()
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
		p.background(0)
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.rotate(p.random(p.TWO_PI))

		const diag = p.dist(0, 0, p.width, p.height)
		const c1 = p.floor(p.random(40, p.random(40, 800)))
		const amp1 = p.random(1, p.random(1, p.random(1, 90)))
		const amp2 = p.random(1, p.random(1, p.random(1, 90)))
		const sh = diag / c1
		p.noStroke()
		for (let i = 0; i < c1; i++) {
			const yy1 = sh * i - diag * 0.5
			const yy2 = sh * (i + 1) - diag * 0.5

			const c2 = p.floor(p.random(8, p.random(8, 100)))
			const sw = (diag * 0.5) / c2
			const ic = p.random(1, p.random(100))
			const dc = p.random(rgbColors.length) * p.random(1) * p.random(1)

			for (let j = 0; j < c2; j++) {
				const y1 = p.map(j, 0, c2, yy1 * amp1, yy1)
				const y2 = p.map(j + 1, 0, c2, yy1 * amp1, yy1)
				const y3 = p.map(j + 1, 0, c2, yy2 * amp1, yy2)
				const y4 = p.map(j, 0, c2, yy2 * amp1, yy2)
				const x1 = sw * j - diag * 0.5
				const x2 = sw * (j + 1) - diag * 0.5
				p.fill(getColor(ic + dc * j))
				p.quad(x1, y1, x2, y2, x2, y3, x1, y4)
			}
			for (let j = 0; j < c2; j++) {
				const y1 = p.map(j, 0, c2, yy1 * amp2, yy1)
				const y2 = p.map(j + 1, 0, c2, yy1 * amp2, yy1)
				const y3 = p.map(j + 1, 0, c2, yy2 * amp2, yy2)
				const y4 = p.map(j, 0, c2, yy2 * amp2, yy2)
				const x1 = diag * 0.5 - sw * j
				const x2 = diag * 0.5 - sw * (j + 1)
				p.fill(getColor(ic + dc * j + c2))
				p.quad(x1, y1, x2, y2, x2, y3, x1, y4)
			}
		}
		p.pop()
	}

	// Palette color at a fractional position, blending neighbors
	const getColor = (value: number): p5.Color => {
		const n = rgbColors.length
		const v = Math.abs(value) % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const t = v % 1
		return p.color(
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gricula",
	})
}

new p5(sketch)
