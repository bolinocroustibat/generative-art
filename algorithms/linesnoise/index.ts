import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

type Square = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let post: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(240)

		// The original's 960 px square, stretched to the longer side
		const size = p.max(p.width, p.height)
		const unit = size / 960
		const squares: Square[] = [{ x: 0, y: 0, s: size }]
		const bb = 4 * unit

		// Children are added without removing the parent, and with div = 2 the
		// 3 x 3 children spill past it, as in the original
		const sub = p.floor(p.random(80))
		for (let i = 0; i < sub; i++) {
			const r = squares[p.floor(p.random(squares.length))]
			const div = p.floor(p.random(2, 4))
			const ms = r.s / div
			for (let dy = 0; dy < 3; dy++) {
				for (let dx = 0; dx < 3; dx++) {
					squares.push({ x: r.x + dx * ms, y: r.y + dy * ms, s: ms })
				}
			}
		}

		p.stroke(0, 10)
		p.strokeWeight(unit)
		for (const r of squares) {
			const xx = r.x + bb * 0.5
			const yy = r.y + bb * 0.5
			const ww = r.s - bb
			const hh = r.s - bb
			p.fill(250)
			p.rect(xx, yy, ww, hh)
			p.fill(20, 240)
			p.ellipse(xx + ww * 0.5, yy + hh * 0.5, ww * 0.2, hh * 0.2)
		}

		applyProcessingFilter(p, post)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "linesnoise",
	})
}

new p5(sketch)
