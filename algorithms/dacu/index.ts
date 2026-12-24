import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)
		// Processing sketch was 960 px wide
		const unit = p.min(p.width, p.height) / 960
		p.strokeWeight(unit)

		const cw = p.floor(p.random(4, p.random(4, 25)))
		const ch = p.floor(cw * p.random(3, 5))
		const ww = p.width / cw
		const hh = p.height / ch
		const m1 = unit
		const m2 = 2 * unit
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				const xx = i * ww
				const yy = j * hh
				p.noStroke()
				p.fill(rcol(40))
				p.rect(xx + m1, yy + m1, ww - m2, hh - m2, m2)
				p.ellipse(xx + ww * 0.5, yy + hh * 0.5, hh * 0.6, hh * 0.6)
				arc2(xx + ww * 0.5, yy + hh * 0.5, 0, ww, rcolRgb(), 150, 0)

				p.noFill()
				const cc = p.floor(p.random(20))
				const hor = p.random(1) < 0.5
				for (let k = 0; k < cc; k++) {
					if (hor) {
						const x1 = p.random(m1, ww - m2)
						const x2 = p.random(m1, ww - m2)
						const amp = hh * p.random(0.5)
						p.stroke(rcol(50))
						p.bezier(
							xx + x1,
							yy + m1,
							xx + x1,
							yy + m1 + amp,
							xx + x2,
							yy + hh - m2 - amp,
							xx + x2,
							yy + hh - m2,
						)
					} else {
						const y1 = p.random(m1, hh - m2)
						const y2 = p.random(m1, hh - m2)
						const amp = ww * p.random(0.5)
						p.stroke(rcol(50))
						p.line(xx + m1, yy + y1, xx + ww - m2, yy + y2)
						p.bezier(
							xx + m1,
							yy + y1,
							xx + m1 + amp,
							yy + y1,
							xx + ww - m2 - amp,
							yy + y2,
							xx + ww - m2,
							yy + y2,
						)
					}
				}
			}
		}
	}

	// Full ring whose alpha fades from the inner to the outer radius
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		rgb: Rgb,
		alpha1: number,
		alpha2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const [r, g, b] = rgb
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, `rgba(${r},${g},${b},${alpha1 / 255})`)
		gradient.addColorStop(1, `rgba(${r},${g},${b},${alpha2 / 255})`)
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, r2, 0, p.TWO_PI)
		if (r1 > 0) ctx.arc(x, y, r1, p.TWO_PI, 0, true)
		ctx.fill()
	}

	const rcolRgb = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	const rcol = (alpha: number): p5.Color => {
		const [r, g, b] = rcolRgb()
		return p.color(r, g, b, alpha)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "dacu",
	})
}

new p5(sketch)
