import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Create a p5.js sketch in instance mode
const sketch = (p: p5) => {
	let seed: number
	let colors: string[]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999)) // Initialize seed
		generate()
	}

	p.draw = (): void => {
		// This is intentionally empty as we're using generate() for drawing
		// Original comment: //if (frameCount%60 == 0) generate();
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(rcol())

		let cc = p.floor(p.random(12, 30)) * 2
		cc = 30 // Override with fixed value as in original
		const ss = (p.width * 1.0) / cc

		p.noStroke()
		p.rectMode(p.CENTER)
		const des1 = p.random(10000)
		const det1 = p.random(0.05)
		const des2 = p.random(10000)
		const det2 = p.random(0.05)
		const des3 = p.random(10000)
		const det3 = p.random(0.05)
		const des4 = p.random(10000)
		const det4 = p.random(0.05)

		for (let j = -1; j <= cc; j++) {
			for (let i = -1; i <= cc; i++) {
				const xx = ss * (i + 0.5)
				const yy = ss * (j + 0.5)

				if ((i + j) % 2 === 0) p.fill(0)
				else p.fill(255)
				p.rect(xx, yy, ss, ss)

				if ((i + j) % 2 === 1) p.fill(0)
				else p.fill(255)

				if (p.noise(des1 + i * det1, des1 + j * det1) < 0.5) {
					p.rect(xx - ss * 0.3, yy - ss * 0.3, ss * 0.2, ss * 0.2)
				}
				if (p.noise(des2 + i * det2, des2 + j * det2) < 0.5) {
					p.rect(xx + ss * 0.3, yy - ss * 0.3, ss * 0.2, ss * 0.2)
				}
				if (p.noise(des3 + i * det3, des3 + j * det3) < 0.5) {
					p.rect(xx + ss * 0.3, yy + ss * 0.3, ss * 0.2, ss * 0.2)
				}
				if (p.noise(des4 + i * det4, des4 + j * det4) < 0.5) {
					p.rect(xx - ss * 0.3, yy + ss * 0.3, ss * 0.2, ss * 0.2)
				}
			}
		}
	}

	// Arc2 function from the original sketch

	// Color utility functions
	const rcol = (): p5.Color => {
		return p.color(colors[p.floor(p.random(colors.length))])
	}

	// Set up keyboard controls
	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "op_prob1",
	})
}

// Create a new p5 instance with the sketch
new p5(sketch)
