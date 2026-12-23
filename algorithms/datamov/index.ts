import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960; sizes follow the canvas diagonal like the original
const REF = 960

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

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = p.color(colors[p.floor(v) % n])
		const c2 = p.color(colors[p.floor(v + 1) % n])
		return p.lerpColor(c1, c2, v % 1)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width, p.height) / REF
		p.background(getRandomColor(p, colors))

		const diag = p.dist(0, 0, p.width, p.height)
		p.push()
		p.translate(p.width * 0.5, p.height * 0.5)
		p.rotate(-p.PI * 0.25)
		p.rectMode(p.CENTER)
		p.stroke(0, 70)
		p.strokeWeight(unit)
		for (let i = 0; i < 600; i++) {
			const x = diag * p.random(-0.5, 0.5)
			const y = -diag * 0.5
			const w = diag * p.random(0.005, 0.055) * p.random(1) * p.random(0.5, 1)
			let h = diag * p.random(0.005, 0.055) * p.random(1) * p.random(0.5, 1)
			h = p.max(h, 3 * unit)
			const dd = p.random(0.2, 0.95)
			const ic = p.random(colors.length)
			let dc = p.random(100) * p.random(1) * p.random(1)
			if (p.random(1) < 0.3) {
				dc = p.floor(p.random(colors.length)) + p.random(0.02)
			}
			// The color step was per pixel of the 960 px original
			for (let j = 0; j < diag; j += h) {
				p.fill(getColor(ic + (dc * j) / unit))
				p.rect(x, y + j, w, h * dd)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "datamov",
	})
}

new p5(sketch)
