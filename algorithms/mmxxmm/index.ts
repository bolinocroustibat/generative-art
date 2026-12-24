import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for per-vertex fill gradients, like Processing's P2D
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const alpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.rectMode(p.CENTER)

		// The original canvas was 3250 px wide
		const unit = p.min(p.width, p.height) / 3250

		const ss = p.random(40, 320) * unit
		const ccx = p.floor(p.width / ss) - 1
		const ccy = p.floor(p.height / ss) - 1
		const bbx = (p.width - ss * ccx) * 0.5
		const bby = (p.height - ss * ccy) * 0.5

		const gc = (p.floor(p.min(p.width, p.height) / ss) + 1) * 4
		const gs = p.min(p.width, p.height) / gc
		const gcx = p.ceil(p.width / gs)
		const gcy = p.ceil(p.height / gs)
		p.noStroke()
		for (let j = 0; j <= gcy; j++) {
			for (let i = 0; i <= gcx; i++) {
				const x = i * gs
				const y = j * gs
				p.fill(255, 8)
				p.push()
				p.translate(x, y)
				p.rotate(p.PI * 0.25)
				p.rect(0, 0, gs * 0.6, gs * 0.6)
				p.pop()
				p.fill(0, 6)
				p.rect(x, y, gs * 0.25, gs * 0.25)
				p.ellipse(x + gs * 0.5, y + gs * 0.5, gs * 0.2, gs * 0.2)
			}
		}

		p.fill(rcol())
		triLine(0, 0, p.width, 0, gcx)
		triLine(p.width, 0, p.width, p.height, gcy)
		triLine(p.width, p.height, 0, p.height, gcx)
		triLine(0, p.height, 0, 0, gcy)

		p.noStroke()
		const ms = ss * 0.5
		for (let j = 0; j < ccy; j++) {
			for (let i = 0; i < ccx; i++) {
				p.push()
				p.translate(bbx + (i + 0.5) * ss, bby + (j + 0.5) * ss)
				p.rotate(p.HALF_PI * 0.5)

				rectShadow(ss * 1.25, rcol(), 140, 0)

				p.beginShape()
				p.fill(rcol())
				p.vertex(-ms, -ms)
				p.vertex(+ms, -ms)
				p.fill(rcol())
				p.vertex(+ms, +ms)
				p.vertex(-ms, +ms)
				p.endShape(p.CLOSE)

				p.beginShape()
				p.fill(0, 0)
				p.vertex(0, -ms)
				p.vertex(0, +ms)
				p.fill(0, 80)
				p.vertex(+ms, +ms)
				p.vertex(+ms, -ms)
				p.endShape(p.CLOSE)

				rectShadow(ss * 0.25, p.color(0), 80, 0)

				p.fill(rcol())
				p.rect(0, 0, ss * 0.2, ss * 0.2)
				p.pop()
			}
		}

		for (let i = 0; i < 100; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(6) * unit
			const ang = p.random(p.TWO_PI)
			const amp = p.random(0.2, 0.3)
			p.fill(alpha(rcol(), 120))
			star(x, y, s, ang, amp)
		}
		p.pop()
	}

	const star = (
		x: number,
		y: number,
		s: number,
		ang: number,
		amp: number,
	): void => {
		const da = p.TWO_PI / 10
		const r = s * 0.5
		p.beginShape()
		for (let i = 0; i < 10; i++) {
			const a = da * i + ang
			p.vertex(x + p.cos(a) * r, y + p.sin(a) * r)
			p.vertex(
				x + p.cos(a + da * 0.5) * r * amp,
				y + p.sin(a + da * 0.5) * r * amp,
			)
		}
		p.endShape(p.CLOSE)
	}

	// Four triangles fading from the center (alpha a1) to the corners (alpha a2)
	const rectShadow = (
		ss: number,
		col: p5.Color,
		a1: number,
		a2: number,
	): void => {
		const r = ss * 0.5 * p.sqrt(2)
		for (let i = 0; i < 4; i++) {
			const ang = p.HALF_PI * (i + 0.5)
			p.beginShape()
			p.fill(alpha(col, a1))
			p.vertex(0, 0)
			p.fill(alpha(col, a2))
			p.vertex(p.cos(ang) * r, p.sin(ang) * r)
			p.vertex(p.cos(ang + p.HALF_PI) * r, p.sin(ang + p.HALF_PI) * r)
			p.endShape(p.CLOSE)
		}
	}

	const triLine = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		cc: number,
	): void => {
		const dist = p.dist(x1, y1, x2, y2)
		const ang1 = p.atan2(y2 - y1, x2 - x1)
		const ang2 = ang1 + p.HALF_PI
		const dd = dist / cc
		for (let i = 0; i < cc; i++) {
			const d1 = i * dd
			const d2 = (i + 1) * dd
			const dm = (d1 + d2) * 0.5
			p.beginShape()
			p.vertex(x1 + p.cos(ang1) * d1, y1 + p.sin(ang1) * d1)
			p.vertex(
				x1 + p.cos(ang1) * dm + p.cos(ang2) * dd * 0.5,
				y1 + p.sin(ang1) * dm + p.sin(ang2) * dd * 0.5,
			)
			p.vertex(x1 + p.cos(ang1) * d2, y1 + p.sin(ang1) * d2)
			p.endShape(p.CLOSE)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mmxxmm",
	})
}

new p5(sketch)
