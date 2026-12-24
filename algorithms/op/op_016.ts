import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)

		const scale = p.min(p.width, p.height) / 960
		const ss = 5 * scale
		const cw = p.floor(p.width / ss)
		const ch = p.floor(p.height / ss)

		p.noStroke()
		p.fill(0)
		const det = p.random(0.01) / scale
		const des = p.random(1000)
		p.noiseDetail(2)
		for (let j = 0; j <= ch; j++) {
			for (let i = 0; i <= cw; i++) {
				const x = i * ss
				const y = j * ss
				const n = p.pow(p.noise(des + x * det, des + y * det), 2)
				const amp = 1.41 * n
				p.ellipse(x, y, ss * amp, ss * amp)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "op/op_016",
	})
}

new p5(sketch)
