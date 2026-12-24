import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 600
const BASE = 600

// Four colored quadrants under a round grid of dots, each dot with a random pie slice.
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

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width / BASE, p.height / BASE)
		const width = p.width / unit
		const height = p.height / unit
		p.push()
		p.scale(unit)
		p.noStroke()
		p.fill(rcol())
		p.rect(0, 0, width / 2, height / 2)
		p.fill(rcol())
		p.rect(0, height / 2, width / 2, height / 2)
		p.fill(rcol())
		p.rect(width / 2, 0, width / 2, height / 2)
		p.fill(rcol())
		p.rect(width / 2, height / 2, width / 2, height / 2)

		const cant = 22
		const dd = BASE / cant
		// The dot grid of the square original, centered on the canvas
		const ox = (width - BASE) / 2
		const oy = (height - BASE) / 2
		for (let j = 0; j < dd; j++) {
			for (let i = 0; i < dd; i++) {
				const x = ox + i * dd + dd / 2
				const y = oy + j * dd + dd / 2
				if (p.dist(x, y, width / 2, height / 2) < (BASE / 2) * 0.8) {
					p.fill(rcol())
					p.ellipse(x, y, dd * 0.8, dd * 0.8)
					const ang = p.random(p.TWO_PI)
					p.fill(rcol())
					p.arc(x, y, dd * 0.6, dd * 0.6, ang, ang + p.random(p.TWO_PI))
				}
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cosita1",
	})
}

new p5(sketch)
