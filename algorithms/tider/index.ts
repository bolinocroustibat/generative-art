import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, fitted to the canvas
const SPACE = 960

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

	// Grid-snapped squares, each with a spiral of dots from its center
	const generate = (): void => {
		p.noiseSeed(seed)
		p.randomSeed(seed)
		p.background(getRandomColor(p, colors))
		p.push()
		const sc = p.min(p.width, p.height) / SPACE
		p.translate((p.width - SPACE * sc) / 2, (p.height - SPACE * sc) / 2)
		p.scale(sc)
		const sep = 9
		const ss = SPACE / sep
		p.noStroke()
		for (let k = 0; k < 8; k++) {
			let xx = p.lerp(
				p.random(-ss, SPACE + ss * 2),
				SPACE * 0.5,
				p.random(p.random(0.2), 1),
			)
			let yy = p.lerp(
				p.random(-ss, SPACE + ss * 2),
				SPACE * 0.5,
				p.random(p.random(0.2), 1),
			)
			let s = SPACE * p.random(0.8)
			s -= s % (ss * 0.2)
			xx -= xx % ss
			yy -= yy % ss
			const c = getRandomColor(p, colors)
			c.setAlpha(254)
			p.fill(c)
			p.rect(xx, yy, s, s)

			const da = p.random(0.3)
			const det = p.random(0.001)
			for (let i = 0; i < 100; i++) {
				const a = da * i
				const d = p.noise(xx * det, yy * det) * 140
				p.fill(getColor(i * det))
				p.ellipse(
					s * 0.5 + xx + p.cos(a) * d,
					s * 0.5 + yy + p.sin(a) * d,
					ss * 0.2,
					ss * 0.2,
				)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tider",
	})
}

new p5(sketch)
