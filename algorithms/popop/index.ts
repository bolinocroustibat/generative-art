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
		// WEBGL for the per-vertex alpha gradients of Processing's P2D
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const withAlpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(255)

		p.push()
		p.translate(-p.width / 2, -p.height / 2)

		const unit = p.min(p.width, p.height) / 960
		const cc = p.floor(p.random(2, 33 * p.random(0.2, 1)))
		const ss = p.min(p.width, p.height) / cc
		const rr = ss * 0.5
		const bb = unit
		const cols = p.ceil(p.width / ss)
		const rows = p.ceil(p.height / ss)
		const ox = (p.width - cols * ss) * 0.5
		const oy = (p.height - rows * ss) * 0.5

		p.noStroke()
		p.rectMode(p.CENTER)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const xx = ox + (i + 0.5) * ss
				const yy = oy + (j + 0.5) * ss
				p.random(1) // fill(255) on a 2% chance, overridden below
				p.fill(rcol())
				p.rect(xx, yy, ss - bb * 2, ss - bb * 2)
				p.noStroke()
				srect(xx, yy, ss, ss, -ss * 0.2, rcol(), 20, 0)
				p.fill(255)
				if (p.random(1) < 0.5) {
					if (p.random(1) < 0.5) p.rect(xx, yy, ss - bb * 2, bb)
					else p.rect(xx, yy, bb, ss - bb * 2)
				}

				if (p.random(1) < 0.6) {
					const left = p.random(1) < 0.5
					const first = p.random(1) < 0.5
					const options: [number, number][][] = [
						[
							[xx + rr, yy - rr],
							[xx - rr, yy - rr],
							[xx - rr, yy + rr],
						],
						[
							[xx + rr, yy - rr],
							[xx + rr, yy + rr],
							[xx - rr, yy + rr],
						],
						[
							[xx - rr, yy - rr],
							[xx - rr, yy + rr],
							[xx + rr, yy + rr],
						],
						[
							[xx - rr, yy - rr],
							[xx + rr, yy - rr],
							[xx + rr, yy + rr],
						],
					]
					const corners = options[(left ? 2 : 0) + (first ? 1 : 0)]
					p.beginShape()
					for (const [vx, vy] of corners) {
						p.fill(255, p.random(256))
						p.vertex(vx, vy)
					}
					p.endShape()
				}

				p.noFill()
				p.stroke(255)
				if (p.random(1) < 0.2) p.ellipse(xx, yy, ss, ss)
				if (p.random(1) < 0.2) p.ellipse(xx, yy, ss * 0.5, ss * 0.5)

				p.fill(255)
				p.ellipse(xx, yy, ss * 0.12, ss * 0.12)
				p.noStroke()
				arc2(xx, yy, ss * 0.12, ss * 0.4, 0, p.TAU, rcol(), 30, 0)
				p.fill(rcol())
				p.ellipse(xx, yy, ss * 0.02, ss * 0.02)

				const amp = 5
				const t = bb * amp
				p.fill(255)
				if (p.random(1) < 0.8)
					p.triangle(
						xx - rr,
						yy - rr,
						xx - rr + t,
						yy - rr,
						xx - rr,
						yy - rr + t,
					)
				if (p.random(1) < 0.8)
					p.triangle(
						xx + rr,
						yy - rr,
						xx + rr - t,
						yy - rr,
						xx + rr,
						yy - rr + t,
					)
				if (p.random(1) < 0.8)
					p.triangle(
						xx + rr,
						yy + rr,
						xx + rr - t,
						yy + rr,
						xx + rr,
						yy + rr - t,
					)
				if (p.random(1) < 0.8)
					p.triangle(
						xx - rr,
						yy + rr,
						xx - rr + t,
						yy + rr,
						xx - rr,
						yy + rr - t,
					)
			}
		}
		p.pop()
	}

	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const amp = a2 - a1
		const ma = p.map(amp, 0, p.TWO_PI, 0, 1)
		const cc = p.max(4, p.floor(p.max(r1, r2) * p.PI * ma))
		const da = amp / cc
		const c1 = withAlpha(col, alp1)
		const c2 = withAlpha(col, alp2)
		for (let i = 0; i < cc; i++) {
			const ang = a1 + da * i
			p.beginShape()
			p.fill(c1)
			p.vertex(x + p.cos(ang) * r1, y + p.sin(ang) * r1)
			p.vertex(x + p.cos(ang + da) * r1, y + p.sin(ang + da) * r1)
			p.fill(c2)
			p.vertex(x + p.cos(ang + da) * r2, y + p.sin(ang + da) * r2)
			p.vertex(x + p.cos(ang) * r2, y + p.sin(ang) * r2)
			p.endShape(p.CLOSE)
		}
	}

	const srect = (
		x: number,
		y: number,
		w: number,
		h: number,
		bb: number,
		col: p5.Color,
		a1: number,
		a2: number,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		const c1 = withAlpha(col, a1)
		const c2 = withAlpha(col, a2)
		const sides: [number, number][][] = [
			[
				[x - mw, y - mh],
				[x + mw, y - mh],
				[x + mw + bb, y - mh - bb],
				[x - mw - bb, y - mh - bb],
			],
			[
				[x + mw, y - mh],
				[x + mw, y + mh],
				[x + mw + bb, y + mh + bb],
				[x + mw + bb, y - mh - bb],
			],
			[
				[x + mw, y + mh],
				[x - mw, y + mh],
				[x - mw - bb, y + mh + bb],
				[x + mw + bb, y + mh + bb],
			],
			[
				[x - mw, y + mh],
				[x - mw, y - mh],
				[x - mw - bb, y - mh - bb],
				[x - mw - bb, y + mh + bb],
			],
		]
		for (const side of sides) {
			p.beginShape()
			p.fill(c1)
			p.vertex(side[0][0], side[0][1])
			p.vertex(side[1][0], side[1][1])
			p.fill(c2)
			p.vertex(side[2][0], side[2][1])
			p.vertex(side[3][0], side[3][1])
			p.endShape(p.CLOSE)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "popop",
	})
}

new p5(sketch)
