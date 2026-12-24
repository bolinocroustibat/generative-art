import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// texturasPuntitos (2014): a vertical two-color gradient with a skewed grid of white
// dots. The grid is centered on the top-left corner, as in the original, so only its
// lower-right quarter shows.
const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		// The Processing sketch was 600 x 600: cover the canvas with it
		const unit = p.max(p.width, p.height) / 600
		p.push()
		p.scale(unit)
		const col1 = p.color(p.random(256), p.random(256), p.random(256))
		const col2 = p.color(p.random(256), p.random(256), p.random(256))
		// One-pixel rows of the gradient, drawn as fills so they do not band when scaled
		p.noStroke()
		for (let i = 0; i < 600; i++) {
			p.fill(p.lerpColor(col1, col2, p.map(i, 0, 600, 0, 1)))
			p.rect(0, i, 600, 1.05)
		}
		// The dots keep the last stroke color of the gradient
		p.stroke(p.lerpColor(col1, col2, p.map(599, 0, 600, 0, 1)))
		p.strokeWeight(1)
		p.fill(255)
		circulo(600, p.random(p.TWO_PI), 20, 10)
		p.pop()
	}

	const circulo = (d: number, ang: number, sep: number, tam: number): void => {
		const count = Math.trunc(d / sep)
		const mc = Math.trunc(count / 2)
		for (let i = -mc; i < mc; i++) {
			for (let j = -mc; j < mc; j++) {
				p.ellipse(p.cos(ang) * i * sep, p.sin(ang) * j * sep, tam, tam)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "texturaspuntitos",
	})
}

new p5(sketch)
