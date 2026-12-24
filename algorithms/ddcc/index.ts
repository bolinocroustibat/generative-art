import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Point = [number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.background(255)
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// The original was 960 x 960
		const span = p.min(p.width, p.height)
		const unit = span / 960

		const top = rcol()
		const bottom = rcol()
		const wash = ctx.createLinearGradient(0, 0, 0, p.height)
		wash.addColorStop(0, rgba(top, 10))
		wash.addColorStop(1, rgba(bottom, 10))
		ctx.fillStyle = wash
		ctx.fillRect(0, 0, p.width, p.height)

		p.noStroke()
		// Same density of tiles on any aspect ratio
		const c = p.floor((p.random(5000) * p.width * p.height) / (span * span))

		p.rectMode(p.CENTER)

		for (let k = 0; k < c; k++) {
			const ss = span / p.floor(2 ** p.floor(p.random(p.random(1, 7), 7)))
			let xx = p.random(p.width + ss)
			let yy = p.random(p.height + ss)

			xx -= xx % ss
			yy -= yy % ss

			const rnd = p.floor(p.random(4))

			if (rnd === 0) {
				p.noStroke()
				arc2(xx, yy, ss, ss * 1.6, [0, 0, 0], 10, 0)
				arc2(xx, yy, ss, ss * 0.4, rcol(), 220, 0)
			}
			if (rnd === 1) {
				const str = p.random(1) < 0.5
				p.noStroke()
				p.noFill()

				if (str) {
					const col = rcol()
					p.fill(col[0], col[1], col[2])
					p.rect(xx - ss * 0.5, yy - ss * 0.5, ss, ss)
					srect(xx, yy, ss, ss, ss * 0.2, rcol(), 80, 0)
				} else {
					const sstr = p.random(1, 4) * unit
					p.strokeWeight(sstr)
					const col = rcol()
					p.stroke(col[0], col[1], col[2])
					p.rect(xx - ss * 0.5, yy - ss * 0.5, ss - sstr, ss - sstr)
					p.rect(xx - ss * 0.5, yy - ss * 0.5, ss * 0.2, ss * 0.2)
				}
			}
			if (rnd === 2) {
				const cc = p.floor(p.random(2, 7))
				const s = ss / cc
				p.noStroke()
				for (let j = 0; j < cc; j++) {
					for (let i = 0; i < cc; i++) {
						const col = rcol()
						p.fill(col[0], col[1], col[2])
						p.rect(xx + s * i, yy + s * j, s * 0.8, s * 0.8)
					}
				}
			}
		}
	}

	// Ring between diameters s1 and s2, fading from alpha alp1 to alp2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, alp1))
		gradient.addColorStop(1, rgba(col, alp2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, p.max(r1, r2), 0, p.TAU)
		ctx.arc(x, y, p.min(r1, r2), p.TAU, 0, true)
		ctx.fill()
	}

	// Shadow around a w x h rectangle centered on (x, y), fading out over bb
	const srect = (
		x: number,
		y: number,
		w: number,
		h: number,
		bb: number,
		col: Rgb,
		a1: number,
		a2: number,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		fadeQuad(
			[
				[x - mw, y - mh],
				[x + mw, y - mh],
				[x + mw + bb, y - mh - bb],
				[x - mw - bb, y - mh - bb],
			],
			col,
			a1,
			a2,
		)
		fadeQuad(
			[
				[x + mw, y - mh],
				[x + mw, y + mh],
				[x + mw + bb, y + mh + bb],
				[x + mw + bb, y - mh - bb],
			],
			col,
			a1,
			a2,
		)
		fadeQuad(
			[
				[x + mw, y + mh],
				[x - mw, y + mh],
				[x - mw - bb, y + mh + bb],
				[x + mw + bb, y + mh + bb],
			],
			col,
			a1,
			a2,
		)
		fadeQuad(
			[
				[x - mw, y + mh],
				[x - mw, y - mh],
				[x - mw - bb, y - mh - bb],
				[x - mw - bb, y + mh + bb],
			],
			col,
			a1,
			a2,
		)
	}

	// Quad whose first edge has alpha a1 and whose opposite edge has alpha a2
	const fadeQuad = (
		quad: [Point, Point, Point, Point],
		col: Rgb,
		a1: number,
		a2: number,
	): void => {
		const [a, b, c, d] = quad
		const gradient = ctx.createLinearGradient(
			(a[0] + b[0]) * 0.5,
			(a[1] + b[1]) * 0.5,
			(c[0] + d[0]) * 0.5,
			(c[1] + d[1]) * 0.5,
		)
		gradient.addColorStop(0, rgba(col, a1))
		gradient.addColorStop(1, rgba(col, a2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(a[0], a[1])
		ctx.lineTo(b[0], b[1])
		ctx.lineTo(c[0], c[1])
		ctx.lineTo(d[0], d[1])
		ctx.closePath()
		ctx.fill()
	}

	const rgba = (col: Rgb, alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ddcc",
	})
}

new p5(sketch)
