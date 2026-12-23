import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The 960 px original is scaled to the short side of the canvas; the shape count follows the area.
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
		p.background(rcol())
		p.randomSeed(seed)

		const unit = p.min(p.width, p.height) / 960
		const w = p.width / unit
		const h = p.height / unit
		const count = p.round((4000 * w * h) / (960 * 960))

		p.push()
		p.scale(unit)
		p.strokeWeight(1)
		p.noStroke()
		for (let i = 0; i < count; i++) {
			const x = p.random(w)
			const y = p.random(h)
			let s = 960 * p.random(0.02, p.random(0.1))
			const rnd = p.floor(p.random(3))

			if (rnd === 0) {
				p.noStroke()
				p.fill(0)
				p.ellipse(x + s * 0.2, y + s * 0.2, s, s)
				p.fill(rcol())
				if (p.random(1) < 0.2) {
					p.stroke(rcol())
					p.strokeWeight(p.random(s * 0.1))
				}
				p.ellipse(x, y, s, s)
			}
			if (rnd === 1) {
				const ss = 960 * p.random(0.02, 0.1)
				const a = p.random(p.TWO_PI)
				const dx = p.cos(a) * ss * 0.5
				const dy = p.sin(a) * ss * 0.5
				s = ss * p.random(0.05, 0.1)
				p.strokeWeight(s)
				const dd = ss * 0.04
				p.stroke(0)
				p.line(x - dx + dd, y - dy + dd, x + dx + dd, y + dy + dd)
				p.stroke(rcol())
				p.line(x - dx, y - dy, x + dx, y + dy)
			}
			if (rnd === 2) {
				const a = p.random(p.TWO_PI)
				const c = p.floor(p.random(3, 6))
				p.noStroke()
				p.fill(0)
				poly(x + s * 0.2, y + s * 0.2, s, a, c)
				p.fill(rcol())
				if (p.random(1) < 0.2) {
					p.stroke(rcol())
					p.strokeWeight(p.random(s * 0.1))
				}
				poly(x, y, s, a, c)
			}
		}
		p.pop()
	}

	const poly = (
		x: number,
		y: number,
		s: number,
		a: number,
		c: number,
	): void => {
		const r = s * 0.5
		const da = p.TWO_PI / c
		p.beginShape()
		for (let i = 0; i < c; i++) {
			const ang = da * i + a
			p.vertex(x + p.cos(ang) * r, y + p.sin(ang) * r)
		}
		p.endShape(p.CLOSE)
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "s90s",
	})
}

new p5(sketch)
