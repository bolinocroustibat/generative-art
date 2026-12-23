import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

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
		p.noiseSeed(seed)
		p.background(250)
		const span = p.max(p.width, p.height)
		// Five layers of noisy dot grids; each layer inverts everything below it
		for (let k = 0; k < 5; k++) {
			p.filter(p.INVERT, undefined, false)
			const count = p.floor(p.random(10, 200 * p.random(1)))
			const ss = span / (count + 1)

			const des = ss
			const det = p.random(0.1)
			p.noStroke()
			p.fill(10)
			for (let j = -2; j < count + 2; j++) {
				for (let i = -2; i < count + 2; i++) {
					const s = ss * (0.5 + p.noise(i * det + 34, j * det + 34) * 0.5)
					const x = des + i * ss + ss * p.noise(i * det, j * det) * 0.5
					const y =
						des + j * ss + ss * p.noise(i * det + 100, j * det + 100) * 0.5
					p.ellipse(x, y, s, s)
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gridandpoints",
	})
}

new p5(sketch)
