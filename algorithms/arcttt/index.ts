import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas.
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

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// Annular sector from diameter s1 to s2, fading from alp1 (inner) to alp2 (outer).
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: string,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const c = p.color(col)
		const rgba = (a: number): string =>
			`rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${a / 255})`
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(alp1))
		gradient.addColorStop(1, rgba(alp2))
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, a1, a2)
		ctx.arc(x, y, r1, a2, a1, true)
		ctx.closePath()
		ctx.fill()
		ctx.restore()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		p.push()
		const scale = p.max(p.width, p.height) / SPACE
		p.translate((p.width - SPACE * scale) / 2, (p.height - SPACE * scale) / 2)
		p.scale(scale)

		p.background(rcol())
		p.noStroke()
		const cc = p.floor(p.random(6, p.random(9, 12)))
		const ss = SPACE / cc

		for (let i = 0; i < cc * cc * 2; i++) {
			const xx = ss * (p.floor(p.random(1, cc - 1)) + 0.5)
			const yy = ss * (p.floor(p.random(1, cc - 1)) + 0.5)
			// Two discarded picks keep the random sequence of the layout.
			rcol()
			rcol()

			if (p.random(1) < 0.4) {
				const dir = p.floor(p.random(4))
				const ang = dir * p.HALF_PI
				p.fill(rcol())
				const dx = dir === 0 || dir === 3 ? -ss * 0.5 : ss * 0.5
				const dy = dir === 0 || dir === 1 ? -ss * 0.5 : ss * 0.5
				p.arc(xx + dx, yy + dy, ss * 2, ss * 2, ang, ang + p.HALF_PI)
				const alp = p.random(110, 130)
				arc2(xx + dx, yy + dy, 0, ss * 2, ang, ang + p.HALF_PI, rcol(), alp, 0)
				arc2(
					xx + dx,
					yy + dy,
					ss * 2,
					ss * 4,
					ang,
					ang + p.HALF_PI,
					rcol(),
					alp,
					0,
				)
			}

			if (p.random(1) < 0.5) {
				rcol()
				const ddx = p.floor(p.random(-2, 2)) * ss * 0.5
				const ddy = p.floor(p.random(-2, 2)) * ss * 0.5
				if (p.random(1) < 0.05) {
					p.fill(rcol())
					const c = p.floor(p.random(4))
					p.arc(xx, yy, ss * 2, ss * 2, p.HALF_PI * c, p.HALF_PI * (c + 1))
					arc2(
						xx,
						yy,
						ss * 2,
						ss * 4,
						p.HALF_PI * c,
						p.HALF_PI * (c + 1),
						rcol(),
						p.random(30, 50),
						0,
					)
				}
				if (p.random(1) < 0.15) {
					p.fill(rcol())
					p.ellipse(xx + ddx, yy + ddy, ss, ss)
					arc2(
						xx + ddx,
						yy + ddy,
						ss,
						ss * 2,
						0,
						p.TWO_PI,
						rcol(),
						p.random(30, 50),
						0,
					)
				}
				if (p.random(1) < 0.8) {
					const s2 = ss * 0.2
					p.fill(rcol())
					p.ellipse(xx, yy, s2, s2)
				}
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "arcttt",
	})
}

new p5(sketch)
