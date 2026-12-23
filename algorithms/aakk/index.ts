import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Point = [number, number]

// Processing works in 32-bit floats: cos(HALF_PI) is slightly negative there.
// Rounding the angles the same way keeps the original light/dark bevel pattern.
const HALF_PI_F = Math.fround(Math.PI / 2)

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
		p.background(getRandomColor(p, colors))

		const cc = p.floor(p.random(12, 21))
		const ss = p.width / cc
		const bb = ss * 0.18
		const rows = p.ceil(p.height / ss)

		const alp = 100
		p.noStroke()

		p.random(0.01) // det, unused in the original
		p.random(1000) // des, unused in the original
		const c1 = p.floor(p.random(4))
		const c2 = p.floor(p.random(4))

		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cc; i++) {
				const xx = i * ss
				const yy = j * ss
				if ((i + j) % 2 === 0) p.fill(80, 0, 200)
				else p.fill(80, 200, 0)
				p.rect(xx, yy, ss, ss)

				const ind = j * c1 * cc + i * c2
				let ang = Math.fround(ind * HALF_PI_F)

				const sides: [Point, Point, Point, Point][] = [
					[
						[xx, yy],
						[xx + ss, yy],
						[xx + ss - bb, yy + bb],
						[xx + bb, yy + bb],
					],
					[
						[xx + ss, yy + ss],
						[xx + ss, yy],
						[xx + ss - bb, yy + bb],
						[xx + ss - bb, yy + ss - bb],
					],
					[
						[xx + ss, yy + ss],
						[xx, yy + ss],
						[xx + bb, yy + ss - bb],
						[xx + ss - bb, yy + ss - bb],
					],
					[
						[xx, yy],
						[xx, yy + ss],
						[xx + bb, yy + ss - bb],
						[xx + bb, yy + bb],
					],
				]

				for (let k = 0; k < sides.length; k++) {
					if (k > 0) ang = Math.fround(ang + HALF_PI_F)
					const shade = Math.cos(ang) < 0 ? 255 : 0
					fadeQuad(sides[k], shade, alp)
				}
			}
		}
	}

	// Quad whose first two vertices carry the color at `alpha` and the last two are transparent.
	const fadeQuad = (
		quad: [Point, Point, Point, Point],
		shade: number,
		alpha: number,
	): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const [a, b, c, d] = quad
		const gradient = ctx.createLinearGradient(
			(a[0] + b[0]) * 0.5,
			(a[1] + b[1]) * 0.5,
			(c[0] + d[0]) * 0.5,
			(c[1] + d[1]) * 0.5,
		)
		gradient.addColorStop(0, `rgba(${shade},${shade},${shade},${alpha / 255})`)
		gradient.addColorStop(1, `rgba(${shade},${shade},${shade},0)`)
		ctx.save()
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(a[0], a[1])
		ctx.lineTo(b[0], b[1])
		ctx.lineTo(c[0], c[1])
		ctx.lineTo(d[0], d[1])
		ctx.closePath()
		ctx.fill()
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "aakk",
	})
}

new p5(sketch)
