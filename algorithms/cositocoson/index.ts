import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// cositocoson (2014): branching scribbles with a light offset shadow, soft thick
// rings and small crosses on white
// The Processing sketch was 800 x 600 and drew in black and white
const BASE_W = 800
const BASE_H = 600

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const recursion = (px: number, py: number, n0: number): void => {
		if (n0 <= 0) return
		const n = n0 - p.floor(p.random(1, 3))
		const cant = p.floor(p.random(n * 0.2, n * 0.8))
		for (let i = 0; i < cant; i++) {
			const dis = p.random(8, 16)
			const ang = p.random(p.TWO_PI)
			const x = px + p.cos(ang) * dis
			const y = py + p.sin(ang) * dis
			p.stroke(255, 80)
			p.line(px - 1, py - 1, x - 1, y - 1)
			p.stroke(0, 80)
			p.line(px, py, x, y)
			recursion(x, y, n)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const w = p.width / unit
		const h = p.height / unit
		p.push()
		p.scale(unit)
		p.background(255)
		p.strokeWeight(0.8)
		for (let i = 0; i < 20; i++) {
			recursion(p.random(w), p.random(h), p.floor(p.random(6, 12)))
		}
		let cant = p.floor(p.random(20))
		for (let i = 0; i < cant; i++) {
			const tam = p.random(20, 200)
			const x = p.random(w)
			const y = p.random(h)
			p.strokeWeight(tam / 3)
			p.noFill()
			p.stroke(255, 60)
			p.circle(x - 1, y - 1, tam)
			p.stroke(0, 60)
			p.circle(x, y, tam)
		}
		cant = p.floor(p.random(20, 100))
		p.strokeWeight(2)
		for (let i = 0; i < cant; i++) {
			const tam = p.random(2, 60) / 2
			const x = p.random(w)
			const y = p.random(h)
			let ang = p.random(p.PI)
			p.line(
				x + p.cos(ang) * tam,
				y + p.sin(ang) * tam,
				x - p.cos(ang) * tam,
				y - p.sin(ang) * tam,
			)
			ang += p.PI / 2
			p.line(
				x + p.cos(ang) * tam,
				y + p.sin(ang) * tam,
				x - p.cos(ang) * tam,
				y - p.sin(ang) * tam,
			)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cositocoson",
	})
}

new p5(sketch)
