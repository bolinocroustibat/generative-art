import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// The Processing sketch was 960 x 960 with cc x cc square cells
		const span = p.min(p.width, p.height)
		const u = span / 960

		p.background(220)
		p.noStroke()
		p.rectMode(p.CENTER)
		const cc = p.floor(p.random(8, 33))
		const ss = span / cc
		const cols = p.ceil(p.width / ss)
		const rows = p.ceil(p.height / ss)
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cols; i++) {
				p.fill(0, 20)
				p.rect(i * ss, j * ss, ss * 1.02, ss * 1.02)
				p.fill(230)
				p.rect(i * ss, j * ss, ss * 0.1, ss * 0.1)
			}
		}

		const sub = 5
		const des = p.random(1)
		const det = p.random(0.01)
		const ns = ss / sub
		p.fill(0, 40)
		for (let j = 0; j <= rows * sub; j++) {
			for (let i = 0; i <= cols * sub; i++) {
				// Processing truncates the size to whole pixels of the 960 px canvas
				const s2 =
					p.floor((ns * 0.5 * p.noise(des + det * i, des + det * j)) / u) * u
				if (s2 > 0) p.rect(i * ns, j * ns, s2, s2)
			}
		}

		p.fill(255, 40)
		rects(ss / sub, (ss / sub) * 0.1, 100)

		const half = 0.5 * u
		for (let j = 0; j < 100; j++) {
			let x = p.random(p.width)
			let y = p.random(p.height)
			x -= x % ss
			y -= y % ss

			p.strokeWeight(ss * 0.04)
			p.stroke(80)
			p.strokeCap(p.ROUND)
			for (let i = 0; i < cc * cc * 0.04; i++) {
				const ax = x
				const ay = y
				if (p.random(1) < 0.5) {
					x += ss * (1 - p.floor(p.random(2)) * 2)
					y += ss * (1 - p.floor(p.random(2)) * 2)
				}
				p.line(x + half, y + half, ax + half, ay + half)
			}
		}
		p.noStroke()
	}

	const rects = (grid: number, ss: number, cc: number): void => {
		for (let i = 0; i < cc; i++) {
			let xx = p.random(p.width)
			let yy = p.random(p.height)
			xx -= xx % grid
			yy -= yy % grid
			p.rect(xx, yy, ss, ss)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "carto001",
	})
}

new p5(sketch)
