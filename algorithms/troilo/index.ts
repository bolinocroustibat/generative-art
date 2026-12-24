import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { drawCornerShape } from "../../helpers/troil.ts"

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

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = p.color(colors[Math.floor(v) % n])
		const c2 = p.color(colors[Math.floor(v + 1) % n])
		return p.lerpColor(c1, c2, (v % 1) ** 0.6)
	}

	// A grid of cells filled with nested quarter discs or rectangles
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getRandomColor(p, colors))
		const cc = Math.trunc(p.random(4, 12 * p.random(1)))
		const sw = p.width / (cc + 1)
		const sh = p.height / (cc + 1)
		const div = 20
		p.noStroke()
		for (let j = 0; j < cc; j++) {
			for (let i = 0; i < cc; i++) {
				const xx = (i + 0.5) * sw
				const yy = (j + 0.5) * sh
				p.fill(getColor(p.random(colors.length)))
				if (p.random(1) < 0.9) p.rect(xx, yy, sw, sh)
				const rnd = Math.trunc(p.random(2))
				for (let k = 0; k < div; k++) {
					p.fill(getRandomColor(p, colors))
					drawCornerShape(p, rnd, xx, yy, sw, sh, 1 - k / div)
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "troilo",
	})
}

new p5(sketch)
