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

	const fillAlpha = (source: p5.Color, alpha: number): void => {
		const c = p.color(p.red(source), p.green(source), p.blue(source))
		c.setAlpha(alpha)
		p.fill(c)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getRandomColor(p, colors))
		p.push()
		p.scale(p.max(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)

		// Discs, each with a triangle fading out on one corner and a small center dot
		p.noStroke()
		for (let i = 0; i < 400; i++) {
			const xx = p.random(SPACE)
			const yy = p.random(SPACE)
			const ss =
				p.random(20, 900) *
				p.random(1) *
				p.random(1) *
				p.random(1) *
				p.random(1)
			fillAlpha(getRandomColor(p, colors), 220)
			p.ellipse(xx, yy, ss, ss, 48)
			p.ellipse(xx, yy, ss - 5, ss - 5, 48)
			const da = p.TAU / 3
			const r = p.max(0, ss * 0.5 - 5)
			const des = p.random(p.TAU)
			p.fill(getRandomColor(p, colors))
			p.beginShape()
			for (let j = 0; j < 3; j++) {
				const ang = des + da * j
				if (j === 2) fillAlpha(getRandomColor(p, colors), 0)
				p.vertex(xx + Math.cos(ang) * r, yy + Math.sin(ang) * r)
			}
			p.endShape(p.CLOSE)
			p.fill(getRandomColor(p, colors))
			p.ellipse(xx, yy, ss * 0.05, ss * 0.05)
		}
		gl.enable(gl.DEPTH_TEST)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "trastos",
	})
}

new p5(sketch)
