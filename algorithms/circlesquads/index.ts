import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960
const REF_SIZE = 960

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	// The original first draws subdivided quads with circles, grains them pixel by pixel,
	// then calls background(0): only the scattered arcs drawn afterwards reach the image.
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width, p.height) / REF_SIZE
		p.background(0)
		p.noFill()
		const cc = p.floor(p.random(500, 2000))
		for (let i = 0; i < cc; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(14) * p.random(0.1, 1) * unit
			const a1 = p.random(p.TWO_PI)
			const a2 = a1 + p.random(p.PI * 0.8)
			p.stroke(255, p.random(256) * p.random(1) * p.random(1) * p.random(1))
			p.strokeWeight(unit)
			p.arc(x, y, s, s, a1, a2)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circlesquads",
	})
}

new p5(sketch)
