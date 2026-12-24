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
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const sep = 9
	const ss = SPACE / sep

	// Random grid-snapped position, pulled toward the center
	const snapped = (): [number, number] => {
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
		return [xx, yy]
	}

	// Outlined squares, then translucent quads fading between two colors
	const generate = (): void => {
		p.noiseSeed(seed)
		p.randomSeed(seed)
		p.background(getRandomColor(p, colors))
		p.push()
		p.scale(p.min(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.stroke(0)
		p.strokeWeight(1)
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
			const s = SPACE * p.random(0.8)
			xx -= xx % ss
			yy -= yy % ss
			p.fill(getRandomColor(p, colors))
			p.rect(xx, yy, s, s)
		}

		p.noStroke()
		for (let i = 0; i < 10; i++) {
			p.beginShape()
			for (let k = 0; k < 4; k++) {
				const [xx, yy] = snapped()
				if (k % 2 === 0) {
					const c = getRandomColor(p, colors)
					c.setAlpha(p.random(255))
					p.fill(c)
				}
				p.vertex(xx, yy)
			}
			p.endShape(p.CLOSE)
		}
		gl.enable(gl.DEPTH_TEST)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tiger",
	})
}

new p5(sketch)
