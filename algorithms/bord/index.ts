import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to fit the canvas.
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
		ready = true
	}

	// A new grid every 120 frames.
	p.draw = (): void => {
		if (ready && p.frameCount % 120 === 0) {
			seed = p.floor(p.random(999999))
			generate()
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(230)

		const fit = p.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * fit) / 2, (p.height - SPACE * fit) / 2)
		p.scale(fit)

		const cc = p.floor(p.random(8, p.random(12, 32)))
		const ss = SPACE / cc

		p.noStroke()
		p.rectMode(p.CENTER)
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				const x = (i + 0.5) * ss
				const y = (j + 0.5) * ss
				const s = ss * 0.5
				p.fill("#D4D7E0")
				if (p.random(1) < 0.02) p.fill(getRandomColor(p, colors))
				p.rect(x, y, s - 4, s - 4)
				p.fill(getRandomColor(p, colors))
				p.ellipse(x, y, s * 0.5, s * 0.5)
				p.fill(getRandomColor(p, colors))
				p.ellipse(x, y, s * 0.1, s * 0.1)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "bord",
	})
}

new p5(sketch)
