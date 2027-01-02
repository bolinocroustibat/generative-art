import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const withAlpha = (c: p5.Color, alpha: number): string =>
		`rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${alpha / 255})`

	// Ring sector fading from alpha1 at diameter s1 to alpha2 at diameter s2.
	// The gradient is set inside save/restore so that p5 keeps track of the fill; the sector then
	// leaves the fill set to the outer color, which hides the next shapes when alpha2 is 0.
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: p5.Color,
		alpha1: number,
		alpha2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, withAlpha(col, alpha1))
		gradient.addColorStop(1, withAlpha(col, alpha2))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, a1, a2)
		ctx.arc(x, y, r1, a2, a1, true)
		ctx.closePath()
		ctx.fill()
		ctx.restore()
		p.fill(p.red(col), p.green(col), p.blue(col), alpha2)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())
		p.noStroke()

		// Grid laid out in a centered square
		const side = p.min(p.width, p.height)
		p.push()
		p.translate((p.width - side) / 2, (p.height - side) / 2)

		const cc = p.floor(p.random(6, 12))
		const ss = side / cc

		for (let i = 0; i < cc * cc * 2; i++) {
			const xx = ss * (p.floor(p.random(1, cc - 1)) + 0.5)
			const yy = ss * (p.floor(p.random(1, cc - 1)) + 0.5)
			// Two cell fills drawn and left unused, keeping the random sequence
			rcol()
			rcol()

			if (p.random(1) < 0.4) {
				const dir = p.floor(p.random(4))
				const ang = dir * p.HALF_PI
				p.fill(rcol())
				const dx = dir === 0 || dir === 3 ? -ss * 0.5 : ss * 0.5
				const dy = dir === 0 || dir === 1 ? -ss * 0.5 : ss * 0.5
				p.arc(xx + dx, yy + dy, ss * 2, ss * 2, ang, ang + p.HALF_PI, p.PIE)
				arc2(xx + dx, yy + dy, 0, ss * 2, ang, ang + p.HALF_PI, rcol(), 120, 0)
				arc2(
					xx + dx,
					yy + dy,
					ss * 2,
					ss * 4,
					ang,
					ang + p.HALF_PI,
					rcol(),
					120,
					0,
				)
			}

			p.fill(rcol())

			if (p.random(1) < 0.5) {
				p.fill(rcol())
				const ddx = Math.trunc(p.random(-2, 2)) * ss * 0.5
				const ddy = Math.trunc(p.random(-2, 2)) * ss * 0.5
				if (p.random(1) < 0.05) {
					p.fill(rcol())
					const c = p.floor(p.random(4))
					p.arc(
						xx,
						yy,
						ss * 2,
						ss * 2,
						p.HALF_PI * c,
						p.HALF_PI * (c + 1),
						p.PIE,
					)
					arc2(
						xx,
						yy,
						ss * 2,
						ss * 4,
						p.HALF_PI * c,
						p.HALF_PI * (c + 1),
						rcol(),
						50,
						0,
					)
				}
				if (p.random(1) < 0.1) {
					p.ellipse(xx + ddx, yy + ddy, ss, ss)
					p.fill(rcol())
					arc2(xx + ddx, yy + ddy, ss, ss * 2, 0, p.TWO_PI, rcol(), 50, 0)
				}
				p.ellipse(xx, yy, ss * 0.2, ss * 0.2)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "arccir",
	})
}

new p5(sketch)
