import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getRandomColor(p, colors))

		// The Processing sketch was 960 x 960
		const unit = p.height / 960
		const desc = p.random(10000)
		const detc = p.random(0.01) / unit
		// Same dot density on a wider canvas
		const cc = p.round((20000 * p.width) / p.height)
		p.noStroke()
		for (let i = 0; i < cc; i++) {
			const x = p.random(p.width)
			const dy = p.map(i, 0, cc, 0.2, 1) ** 8
			const y = p.height * dy
			const s = 960 * unit * (0.01 + p.random(0.01) * dy)
			p.fill(
				getInterpolatedColor(
					p,
					colors,
					p.noise(desc + x * detc, desc + y * detc) * colors.length * 4,
				),
			)
			p.ellipse(x, y, s, s)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "niponflower",
	})
}

new p5(sketch)
