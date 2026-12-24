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

		// Quads snapped to a 9 x 9 grid, pulled toward the center, with two color corners each
		const sep = 9
		const ss = SPACE / sep
		p.noStroke()
		for (let i = 0; i < 100; i++) {
			p.beginShape()
			for (let k = 0; k < 4; k++) {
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
				xx -= xx % ss
				yy -= yy % ss
				if (k % 2 === 0) fillAlpha(getRandomColor(p, colors), p.random(255))
				p.vertex(xx, yy)
			}
			p.endShape()
		}
		gl.enable(gl.DEPTH_TEST)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "toner",
	})
}

new p5(sketch)
