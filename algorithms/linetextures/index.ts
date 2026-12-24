import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960

const sketch = (p: p5) => {
	let seed: number

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(0)
		p.translate(p.width / 2, p.height / 2)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		p.scale(unit)

		// Rows of dashes across a rotated field that covers the canvas diagonal
		const diag = p.dist(0, 0, p.width, p.height) / unit
		const ang = p.random(p.TWO_PI)

		let dx = -diag * 0.5
		const sep = p.random(3, 30)
		const minLen = p.random(5, 20)
		const maxLen = minLen * p.random(1, 8)
		const b = sep * p.random(0.8, 1)
		p.stroke(255)
		p.fill(0)
		p.strokeWeight(sep * p.random(0.2, 0.9))
		while (dx < diag * 0.5) {
			const cx = p.cos(ang) * dx
			const cy = p.sin(ang) * dx
			let dy = -diag * 0.5
			while (dy < diag * 0.5) {
				const x1 = p.cos(ang + p.HALF_PI) * dy
				const y1 = p.sin(ang + p.HALF_PI) * dy
				dy += p.random(minLen, maxLen)
				const x2 = p.cos(ang + p.HALF_PI) * dy
				const y2 = p.sin(ang + p.HALF_PI) * dy
				dy += b
				p.line(cx + x1, cy + y1, cx + x2, cy + y2)
			}
			dx += sep
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "linetextures",
	})
}

new p5(sketch)
