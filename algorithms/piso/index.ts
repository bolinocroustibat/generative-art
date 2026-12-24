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
	let ctx: CanvasRenderingContext2D
	let det = 0
	let des = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const withAlpha = (c: p5.Color, alpha: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), alpha)

	const rgba = (c: p5.Color, alpha: number): string =>
		`rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`

	const same = (a: p5.Color, b: p5.Color): boolean =>
		p.red(a) === p.red(b) &&
		p.green(a) === p.green(b) &&
		p.blue(a) === p.blue(b)

	// Draws a new color until it differs from the others (gives up on small palettes)
	const pickDifferent = (others: p5.Color[]): p5.Color => {
		let c = rcol()
		for (
			let tries = 0;
			tries < 100 && others.some((o) => same(o, c));
			tries++
		) {
			c = rcol()
		}
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// The original was 960 x 960
		const unit = p.min(p.width, p.height) / 960

		const c1 = rcol()
		const c2 = pickDifferent([c1])
		const c3 = pickDifferent([c1, c2])
		p.background(p.lerpColor(c1, p.color(0), 0.2))
		p.rectMode(p.CENTER)
		p.strokeWeight(unit)

		const amp1 = p.random(0.7, 0.95)
		const amp2 = p.random(0.3, 0.5 - amp1 * 0.5) * 2

		for (let i = 0; i < 10000; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.width * p.random(0.015)
			const a1 = p.random(p.TWO_PI)
			const a2 = a1 + p.random(p.HALF_PI)
			p.stroke(withAlpha(rcol(), 40))
			p.noFill()
			p.arc(x, y, s, s, a1, a2, p.OPEN)
		}

		const cc = p.floor(p.random(3, 8))
		const ss = p.width / cc
		// Square cells: enough rows to cover the height
		const rows = p.max(cc, p.ceil(p.height / ss))

		const div = p.floor(p.random(8, 17))

		det = p.random(0.01) / unit
		des = p.random(100000)

		for (let j = -1; j < rows; j++) {
			for (let i = -1; i < cc; i++) {
				const xx = (i + 0.5) * ss
				const yy = (j + 0.5) * ss
				// Java's % keeps the sign, so -1 is neither even nor odd here
				const even = (i + j) % 2 === 0
				const odd = (i + j) % 2 === 1
				p.fill(even ? c1 : c3)
				p.noStroke()
				p.rect(xx + ss * 0.5, yy + ss * 0.5, ss, ss)
				arc2(
					xx + ss * 0.5,
					yy + ss * 0.5,
					ss * 0.1,
					ss * 0.6,
					odd ? c1 : c3,
					0,
					255,
				)
				p.fill(even ? c3 : c1)
				p.arc(
					xx,
					yy + ss * 0.5,
					ss * 0.2,
					ss * 0.2,
					p.PI * 1.5,
					p.PI * 2.5,
					p.PIE,
				)
				p.arc(
					xx + ss,
					yy + ss * 0.5,
					ss * 0.2,
					ss * 0.2,
					p.PI * 0.5,
					p.PI * 1.5,
					p.PIE,
				)
				p.arc(xx + ss * 0.5, yy, ss * 0.2, ss * 0.2, 0, p.PI, p.PIE)
				p.arc(xx + ss * 0.5, yy + ss, ss * 0.2, ss * 0.2, p.PI, p.TWO_PI, p.PIE)
				p.stroke(withAlpha(rcol(), 40))
				p.fill(withAlpha(rcol(), 16))
				p.rect(xx, yy, ss, ss)
				p.fill(withAlpha(rcol(), 12))
				p.rect(xx - ss * 0.5, yy - ss * 0.5, ss, ss)
				p.noStroke()
				p.fill(withAlpha(rcol(), 8))
				p.ellipse(xx, yy, ss, ss)
			}
		}

		p.noiseDetail(1, 0.5)
		p.noStroke()
		for (let j = -1; j < rows; j++) {
			for (let i = -1; i < cc; i++) {
				const xx = (i + 0.5) * ss
				const yy = (j + 0.5) * ss
				rosca(xx, yy, ss * amp1, div, c1, c2, c3)
				rosca(xx + ss * 0.5, yy + ss * 0.5, ss * amp2, div, c1, c2, c3)
			}
		}
	}

	const rosca = (
		xx: number,
		yy: number,
		ss: number,
		div: number,
		c1: p5.Color,
		c2: p5.Color,
		c3: p5.Color,
	): void => {
		const da = p.TWO_PI / div
		const ww = ss * 0.2
		const hh = (ss * 0.8) / div
		const inv = p.random(1) < 0.5
		p.push()
		p.translate(xx, yy)
		arc2(0, 0, ss * 0.5, ss * 2, rcol(), 20, 0)
		for (let k = 0; k < div; k++) {
			p.rotate(da)
			p.fill(inv ? 0 : 255)
			p.rect(ss * 0.35, -hh * 0.4, ww, hh)
			p.fill(inv ? 255 : 0)
			p.rect(ss * 0.35, hh * 0.4, ww, hh)
			p.fill(c2)
			p.rect(ss * 0.35, 0, ww, hh)
		}
		p.fill(c2)
		p.ellipse(0, 0, ss * 0.6, ss * 0.6)
		p.fill(c3)
		p.ellipse(0, 0, ss * 0.5, ss * 0.5)
		arc2(0, 0, ss * 0.5, ss * 0.1, rcol(), 150, 0)
		const ang = p.noise(des + xx * det, des + yy * det) * p.TAU
		p.fill(rcol())
		p.arc(0, 0, ss * 0.5, ss * 0.5, ang, ang + p.PI, p.PIE)
		p.fill(c1)
		p.ellipse(0, 0, ss * 0.3, ss * 0.3)
		arc2(0, 0, ss * 0.3, ss * 0.2, p.color(0), 20, 0)
		p.fill(255, 40)
		p.ellipse(0, 0, ss * 0.05, ss * 0.05)
		p.pop()
	}

	// Full ring whose alpha goes from shd1 at diameter s1 to shd2 at diameter s2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		shd1: number,
		shd2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r1 === r2) return
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, shd1))
		gradient.addColorStop(1, rgba(col, shd2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, p.max(r1, r2), 0, p.TAU)
		ctx.arc(x, y, p.min(r1, r2), p.TAU, 0, true)
		ctx.closePath()
		ctx.fill()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "piso",
	})
}

new p5(sketch)
