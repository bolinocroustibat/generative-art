import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let unit = 1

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
		p.background(rcol())

		unit = p.min(p.width, p.height) / 960
		p.strokeWeight(unit)

		const cc = p.floor(p.random(4, 17))
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)
		p.stroke(0, 80)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cc; i++) {
				p.fill(rcol())
				p.rect(i * ss, j * ss, ss, ss)
			}
		}

		const snap = (v: number): number => v - (v % ss)
		for (let i = 0; i < 80; i++) {
			const x1 = snap(p.random(p.width + ss))
			const y1 = snap(p.random(p.height + ss))
			const x2 = snap(p.random(p.width + ss))
			const y2 = snap(p.random(p.height + ss))
			const x3 = snap(p.random(p.width + ss))
			const y3 = snap(p.random(p.height + ss))
			p.stroke(0, 40)
			const solid = withAlpha(rcol(), p.random(160, 256))
			const clear = withAlpha(rcol(), 0)
			fadeTriangle(x1, y1, x2, y2, x3, y3, solid, clear)
			tl(x1, y1, x2, y2, x3, y3)
			tl(x2, y2, x3, y3, x1, y1)
			tl(x3, y3, x1, y1, x2, y2)

			p.fill(rcol())
			p.ellipse(x1, y1, ss * 0.02, ss * 0.02)
			p.ellipse(x2, y2, ss * 0.02, ss * 0.02)
			p.ellipse(x3, y3, ss * 0.02, ss * 0.02)
		}
	}

	// Triangle whose first two vertices share one color and the third another.
	// Vertex color interpolation is then a linear gradient from edge 1-2 to vertex 3.
	const fadeTriangle = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		x3: number,
		y3: number,
		solid: p5.Color,
		clear: p5.Color,
	): void => {
		let fx = x1
		let fy = y1
		const ex = x2 - x1
		const ey = y2 - y1
		const len = ex * ex + ey * ey
		if (len > 0) {
			const t = ((x3 - x1) * ex + (y3 - y1) * ey) / len
			fx = x1 + ex * t
			fy = y1 + ey * t
		}
		const context = p.drawingContext as CanvasRenderingContext2D
		if (fx === x3 && fy === y3) {
			p.fill(solid)
		} else {
			const gradient = context.createLinearGradient(fx, fy, x3, y3)
			gradient.addColorStop(0, solid.toString())
			gradient.addColorStop(1, clear.toString())
			p.fill(0)
			context.fillStyle = gradient
		}
		context.beginPath()
		context.moveTo(x1, y1)
		context.lineTo(x2, y2)
		context.lineTo(x3, y3)
		context.closePath()
		context.fill()
		context.stroke()
	}

	const tl = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		x3: number,
		y3: number,
	): void => {
		const cc = p.floor(
			(p.min(p.dist(x1, y1, x2, y2), p.dist(x1, y1, x3, y3)) / unit) * 0.5,
		)
		let ic = p.random(1)
		const dc = p.random(0.04) * p.random(1)
		for (let i = 0; i <= cc; i++) {
			ic += dc
			p.stroke(withAlpha(getInterpolatedColor(p, colors, ic), 180))
			// The original divides by zero here and draws nothing
			if (cc === 0) break
			const v = i / cc
			p.line(
				p.lerp(x1, x2, v),
				p.lerp(y1, y2, v),
				p.lerp(x1, x3, v),
				p.lerp(y1, y3, v),
			)
		}
	}

	const withAlpha = (col: p5.Color, alpha: number): p5.Color => {
		const c = p.color(p.red(col), p.green(col), p.blue(col))
		c.setAlpha(alpha)
		return c
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tabla",
	})
}

new p5(sketch)
