import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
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

	const rcol = (alpha = 255): p5.Color => {
		const c = getRandomColor(p, colors)
		c.setAlpha(p.min(alpha, 255))
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(230)
		p.push()
		p.scale(p.max(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		p.rectMode(p.CENTER)
		p.noStroke()

		// Bars, each trailing a gradient that fades out along its long side
		const cc = 80
		for (let i = 0; i < cc; i++) {
			let x = p.random(SPACE)
			let y = p.random(SPACE)
			x = p.lerp(x, SPACE * 0.5, p.random(0.5))
			y = p.lerp(y, SPACE * 0.5, p.random(0.5))
			let w = SPACE * p.random(0.1, 0.8) * 2
			if (p.random(1) < 0.8) w *= 0.1
			let h = SPACE * p.random(0.1, 0.8) * 2
			if (p.random(1) < 0.8) h *= 0.1
			const sca = p.random(1) * (1 - i / cc) ** 0.2
			w *= sca
			h *= sca
			p.push()
			p.translate(x, y)
			p.rotate(p.floor(p.random(16)) * (p.HALF_PI * 0.25))
			p.fill(rcol())
			p.rect(0, 0, w, h)
			p.beginShape()
			p.fill(rcol(p.random(120, 260)))
			p.vertex(w * 0.5, -h * 0.5)
			p.vertex(w * 0.5, h * 0.5)
			p.fill(rcol(0))
			const amp = p.random(4, p.random(6, 10))
			p.vertex(w * (0.5 + amp), h * 0.5)
			p.vertex(w * (0.5 + amp), -h * 0.5)
			p.endShape()
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "rots",
	})
}

new p5(sketch)
