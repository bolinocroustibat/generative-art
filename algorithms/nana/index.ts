import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960

const sketch = (p: p5): void => {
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

	// Random positions snapped to a grid of the given step
	const snapped = (s: number): [number, number] => {
		let x = p.random(SPACE + s)
		let y = p.random(SPACE + s)
		x -= x % s
		y -= y % s
		return [x, y]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(rcol())
		const unit = p.max(p.width, p.height) / SPACE
		p.translate((p.width - SPACE * unit) * 0.5, (p.height - SPACE * unit) * 0.5)
		p.scale(unit)
		p.rectMode(p.CENTER)
		p.strokeWeight(1)

		let s = 20
		for (let i = 0; i < 200; i++) {
			const [x, y] = snapped(s)
			const ss = p.random(s * 10)
			rcol()
			p.noStroke()
			p.fill(rcol())
			p.rect(x, y, ss, ss)
			p.fill(rcol())
			p.rect(x, y, ss * 0.1, ss * 0.1)
		}

		for (let i = 0; i < 200; i++) {
			const [x, y] = snapped(s)
			p.stroke(rcol())
			p.noFill()
			p.rect(x, y, 120, 120)
		}

		p.noStroke()
		for (let i = 0; i < 200; i++) {
			const [x, y] = snapped(s)
			p.fill(rcol())
			p.rect(x, y, 5, 5)
		}

		s *= 0.25
		for (let i = 0; i < 200; i++) {
			const [x, y] = snapped(s)
			p.fill(rcol())
			const ss = p.random(2)
			p.rect(x, y, ss, ss)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nana",
	})
}

new p5(sketch)
