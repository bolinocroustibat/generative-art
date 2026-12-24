import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// flores (2014): a flower of 3 to 9 petals, each petal a trail of shrinking
// translucent discs fading between two random pastel colors, on white
// The Processing sketch was 800 x 800 and built its colors in code
const BASE = 800

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / BASE
		const w = p.width / unit
		const h = p.height / unit
		p.push()
		p.scale(unit)
		p.background(255)
		p.noStroke()
		const cant = p.floor(p.random(3, 10))
		const ang = p.random(p.TWO_PI)
		const tam = p.random(40, BASE * 0.9)
		const dis = tam * p.random(0.5, 1.1)
		const da = p.TWO_PI / cant
		const c1 = p.color(
			p.random(100, 256),
			p.random(100, 256),
			p.random(100, 256),
			p.random(10, 50),
		)
		const c2 = p.color(
			p.random(100, 256),
			p.random(100, 256),
			p.random(100, 256),
			p.random(10, 50),
		)
		for (let i = 0; i < cant; i++) {
			const cc = p.floor(p.random(10, 40))
			for (let j = 0; j < cc; j++) {
				const t = dis * (1 - j / cc)
				const x = w / 2 + p.cos(ang + da * i) * t
				const y = h / 2 + p.sin(ang + da * i) * t
				p.fill(p.lerpColor(c1, c2, j / cc))
				p.circle(x, y, t)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "flores",
	})
}

new p5(sketch)
