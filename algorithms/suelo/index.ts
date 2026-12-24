import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

const sketch = (p: p5) => {
	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		generate()
	}

	// Concentric rings under a tiled floor pattern of diagonals, squares and dots
	const generate = (): void => {
		p.background(255)
		p.push()
		const s = p.max(p.width, p.height) / SPACE
		p.translate((p.width - SPACE * s) / 2, (p.height - SPACE * s) / 2)
		p.scale(s)
		p.noFill()
		p.strokeWeight(2.5)
		p.stroke(0, 180)
		for (let i = 0; i < 96; i += 2) {
			const ss = p.map(i, 0, 64, 0, SPACE)
			p.ellipse(SPACE * 0.5, SPACE * 0.5, ss, ss)
		}

		const div = 8
		const ss = SPACE / div
		const dd = ss / 4
		for (let j = -1; j < div; j++) {
			for (let i = -1; i < div; i++) {
				const x = ss * i
				const y = ss * j
				p.line(x, y, x + dd, y + dd)
				p.line(x + ss, y, x + ss - dd, y + dd)
				p.line(x + ss, y + ss, x + ss - dd, y + ss - dd)
				p.line(x, y + ss, x + dd, y + ss - dd)

				p.line(x, y, x + dd, y)
				p.line(x, y, x, y + dd)
				p.line(x + ss, y + ss, x + ss - dd, y + ss)
				p.line(x + ss, y + ss, x + ss, y + ss - dd)

				p.line(x, y + dd, x + dd, y + dd * 2)
				p.line(x, y + dd * 3, x + dd, y + dd * 2)
				p.line(x + ss, y + dd, x + dd * 3, y + dd * 2)
				p.line(x + ss, y + dd * 3, x + dd * 3, y + dd * 2)

				p.line(x + dd, y, x + dd * 2, y + dd)
				p.line(x + dd * 3, y, x + dd * 2, y + dd)
				p.line(x + dd, y + ss, x + dd * 2, y + dd * 3)
				p.line(x + dd * 3, y + ss, x + dd * 2, y + dd * 3)

				p.rect(x + dd, y + dd, dd * 2, dd * 2)
				p.ellipse(x + dd * 2, y + dd * 2, dd, dd)

				let mul = (((i + j + 1) % 2) + 1) * 0.5
				p.ellipse(x + ss, y + dd * 2, dd * mul, dd * mul)
				mul = (((i + j + (j % 2)) % 2) + 1) * 0.5
				p.ellipse(x + dd * 2, y + ss, dd * mul, dd * mul)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: generate,
		algorithmName: "suelo",
	})
}

new p5(sketch)
