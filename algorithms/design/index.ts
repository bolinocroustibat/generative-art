import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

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
		// The original picks the two base colors before seeding
		const back = rcolIndex()
		let col = rcolIndex()
		while (back === col && colors.length > 1) col = rcolIndex()

		p.background(colors[back])
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// The original was 960 x 960
		const span = p.min(p.width, p.height)

		const cc = p.floor(p.random(12, 100))
		const ddd = span / cc
		const sss = ddd * p.random(0.1, 0.8)
		const cols = p.ceil(p.width / ddd)
		const rows = p.ceil(p.height / ddd)

		p.noStroke()
		for (let j = 0; j <= rows; j++) {
			for (let i = 0; i <= cols; i++) {
				p.fill(0)
				p.ellipse((i + 0.1) * ddd, (j + 0.1) * ddd, sss, sss)
				p.fill(colors[col])
				p.ellipse(i * ddd, j * ddd, sss, sss)
			}
		}

		// Same density of shapes on any aspect ratio
		const count = p.round((200 * p.width * p.height) / (span * span))
		p.noStroke()
		for (let i = 0; i < count; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			let s = span * p.random(0.02, p.random(0.2))
			const rnd = p.floor(p.random(4))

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
				const ss = span * p.random(0.02, 0.1)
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
				const str = p.random(1) < 0.2
				p.noStroke()
				p.noFill()
				if (str) {
					p.stroke(0)
					p.strokeWeight(p.random(s * 0.1))
				} else {
					p.fill(0)
				}
				poly(x + s * 0.2, y + s * 0.2, s, a, c)
				if (str) {
					p.stroke(rcol())
					p.strokeWeight(p.random(s * 0.1))
				} else {
					p.fill(rcol())
				}
				poly(x, y, s, a, c)
			}
			if (rnd === 3) {
				const ss = span * p.random(0.02, 0.2)
				const a = p.random(p.TWO_PI)
				const dx = p.cos(a) * ss * 0.5
				const dy = p.sin(a) * ss * 0.5
				s = ss * p.random(0.05, 0.1)
				p.strokeWeight(s)
				const dd = ss * 0.04
				const a1 = p.random(p.TWO_PI * 4)
				const a2 = p.random(p.TWO_PI * 4)
				const amp = ss * p.random(0.05, 0.3)
				p.stroke(0)
				lineSine(
					x - dx + dd,
					y - dy + dd,
					a1,
					x + dx + dd,
					y + dy + dd,
					a2,
					amp,
				)
				p.stroke(rcol())
				lineSine(x - dx, y - dy, a1, x + dx, y + dy, a2, amp)
			}
		}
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

	// Line from (x1, y1) to (x2, y2) waving sideways by a cosine from phase a1 to a2
	const lineSine = (
		x1: number,
		y1: number,
		a1: number,
		x2: number,
		y2: number,
		a2: number,
		s: number,
	): void => {
		const res = p.floor(p.dist(x1, y1, x2, y2) + 2) * 2
		const ang = p.atan2(y2 - y1, x2 - x1)
		p.noFill()
		p.beginShape()
		const dx = p.cos(ang - p.HALF_PI)
		const dy = p.sin(ang - p.HALF_PI)
		for (let i = 0; i <= res; i++) {
			const xx = p.map(i, 0, res, x1, x2)
			const yy = p.map(i, 0, res, y1, y2)
			const aa = p.cos(p.map(i, 0, res, a1, a2)) * s
			p.vertex(xx + aa * dx, yy + aa * dy)
		}
		p.endShape()
	}

	const rcolIndex = (): number => {
		return p.floor(p.random(colors.length))
	}

	const rcol = (): string => {
		return colors[rcolIndex()]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "design",
	})
}

new p5(sketch)
