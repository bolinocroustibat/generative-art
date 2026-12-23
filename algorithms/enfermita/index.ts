import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 600 x 800; sizes scale with the canvas area
const DESIGN_AREA = 600 * 800

// A thousand random-colored target circles, each crowned with a ring of white dots
const sketch = (p: p5) => {
	let seed: number

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.sqrt((p.width * p.height) / DESIGN_AREA)
		// Processing's default background
		p.background(204)
		for (let i = 0; i < 1000; ++i) {
			p.stroke(p.random(256), p.random(256), p.random(256), 50)
			const x = p.random(p.width)
			const y = p.random(p.height)
			const dim = p.random(20, 400) * unit
			circulo(x, y, dim, p.floor(p.random(5, 20)))
			p.fill(255, 190)
			circulo2(x, y, dim, p.floor(p.random(5, 20)))
		}
	}

	const circulo = (x: number, y: number, dim: number, cant: number): void => {
		const tam = dim / 2 / cant
		p.strokeWeight(tam / 4)
		p.noFill()
		for (let i = 0; i < cant; i++) {
			p.ellipse(x, y, tam * i, tam * i)
		}
	}

	const circulo2 = (x: number, y: number, dim: number, cant: number): void => {
		const r = dim / 2
		const da = p.TWO_PI / cant
		for (let i = 0; i < cant; i++) {
			p.ellipse(
				x + p.cos(i * da) * r,
				y + p.sin(i * da) * r,
				r / cant,
				r / cant,
			)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "enfermita",
	})
}

new p5(sketch)
