import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(252, 250, 245)
		const unit = p.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * unit) / 2, (p.height - SPACE * unit) / 2)
		p.scale(unit)

		p.noStroke()
		p.fill(getColor(p.random(colors.length)))
		p.ellipse(SPACE * 0.5, SPACE * 0.5, SPACE * 0.6, SPACE * 0.6)

		const aa = p.random(-0.2, 0.2) * p.random(1)
		rama(
			SPACE * p.random(0.48, 0.52),
			SPACE * 1.9,
			SPACE * p.random(0.02, 0.04),
			SPACE * 0.9,
			p.PI * 1.5 + aa,
			9,
		)
		p.pop()
	}

	// A tapered quad with its shadow pushed toward a point below the picture
	const rama = (
		x: number,
		y: number,
		w: number,
		h: number,
		a: number,
		iteration: number,
	): void => {
		const ite = iteration - 1
		const nx = x + p.cos(a) * h
		const ny = y + p.sin(a) * h
		if (ite > 0) {
			const mw1 = w * 0.6
			const mw2 = w * 0.1
			const corners: [number, number][] = [
				[x + p.cos(a - p.HALF_PI) * mw1, y + p.sin(a - p.HALF_PI) * mw1],
				[x + p.cos(a + p.HALF_PI) * mw1, y + p.sin(a + p.HALF_PI) * mw1],
				[nx + p.cos(a + p.HALF_PI) * mw2, ny + p.sin(a + p.HALF_PI) * mw2],
				[nx + p.cos(a - p.HALF_PI) * mw2, ny + p.sin(a - p.HALF_PI) * mw2],
			]
			p.noStroke()
			p.fill(0, 50)
			p.beginShape()
			for (const [cx, cy] of corners) {
				p.vertex(p.lerp(cx, SPACE * 0.2, 0.6), p.lerp(cy, SPACE, 0.6))
			}
			p.endShape(p.CLOSE)

			p.fill(getColor(ite))
			p.beginShape()
			for (const [cx, cy] of corners) p.vertex(cx, cy)
			p.endShape(p.CLOSE)

			p.fill(0)
			p.ellipse(x, y, mw1 * 0.5, mw1 * 0.5)
			p.ellipse(nx, ny, mw2 * 0.5, mw2 * 0.5)

			let cc = p.int(p.random(2, p.random(2, 4.6) * p.random(1)))
			for (let k = 0; k < cc; k++) {
				const v = p.random(p.random(0.3, 0.5), 1)
				const aa =
					a +
					(p.random(-1, 1) * p.random(0.8, 4.2) + p.random(-0.4, 0.4)) *
						p.random(p.random(1), 1) *
						p.random(1)
				rama(
					p.lerp(x, nx, v),
					p.lerp(y, ny, v),
					w * p.random(0.6, 0.8) * 0.9,
					h * p.random(0.6, 0.8) * 0.9,
					aa,
					ite - p.int(p.random(1.1)),
				)
			}
			// Keeps the random sequence of the original picture
			cc = p.int(p.random(-20, 2))
			for (let k = 0; k < cc; k++) {
				p.random(0.2, 0.6)
				rcol()
			}
		} else if (p.random(1) < 0.002) {
			rcol()
			p.random(20)
		}
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[Math.floor(v) % colors.length])
		const c2 = p.color(colors[Math.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, (v % 1) ** 0.6)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "brotes2020",
	})
}

new p5(sketch)
