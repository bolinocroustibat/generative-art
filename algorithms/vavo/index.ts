import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const da1 = p.random(0.001)
		const da2 = p.random(0.001)
		const da3 = p.random(0.001)

		p.push()
		p.scale(p.max(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		p.lights()
		p.noStroke()

		// A grid of 3D crosses, each turned by three noise fields
		const sub = 16
		const ss = SPACE / sub
		for (let j = 0; j < sub; j++) {
			for (let i = 0; i < sub; i++) {
				const xx = (i + 0.5) * ss
				const yy = (j + 0.5) * ss
				p.push()
				p.translate(xx, yy)
				p.rotateX(simplexNoise(xx * da1, yy * da1, seed * 0.01) * p.TAU * 2)
				p.rotateY(simplexNoise(xx * da2, seed * 0.01, yy * da2) * p.TAU * 2)
				p.rotateZ(simplexNoise(seed * 0.01, xx * da3, yy * da3) * p.TAU * 2)
				p.fill(getRandomColor(p, colors))
				p.box(ss * 1.1, ss * 0.1, ss * 0.1)
				p.box(ss * 0.1, ss * 1.1, ss * 0.1)
				p.box(ss * 0.1, ss * 0.1, ss * 1.1)
				p.pop()
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "vavo",
	})
}

new p5(sketch)
