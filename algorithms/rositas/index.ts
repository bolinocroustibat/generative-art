import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

// The original's arc2 builds rings from quads whose alpha fades from the inner to the outer
// radius: here each ring is a radial gradient. The 960 px original is scaled to the canvas.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const w = p.width
		const h = p.height
		const span = p.min(w, h)

		const back = ctx.createLinearGradient(0, 0, 0, h)
		back.addColorStop(0, css(rcol(), 255))
		back.addColorStop(1, css(rcol(), 255))
		ctx.fillStyle = back
		ctx.fillRect(0, 0, w, h)

		const c = p.round((5400 * w * h) / (span * span))
		for (let i = 0; i < c; i++) {
			let xx = p.random(w)
			let yy = p.random(h)
			const ss = span / p.floor(2 ** p.floor(p.random(p.random(1, 8), 8)))

			xx = xx - (xx % ss) + ss * 0.5
			yy = yy - (yy % ss) + ss * 0.5

			arc2(xx, yy, ss, ss * 1.6, [0, 0, 0], 10, 0)
			arc2(xx, yy, ss, ss * 0.4, rcol(), 20, 0)
		}
	}

	// Full ring between diameters s1 and s2, alpha alp1 at s1 and alp2 at s2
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
		const inner = Math.min(r1, r2)
		const outer = Math.max(r1, r2)
		const gradient = ctx.createRadialGradient(x, y, inner, x, y, outer)
		gradient.addColorStop(0, css(col, r1 <= r2 ? alp1 : alp2))
		gradient.addColorStop(1, css(col, r1 <= r2 ? alp2 : alp1))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, outer, 0, Math.PI * 2)
		ctx.moveTo(x + inner, y)
		ctx.arc(x, y, inner, 0, Math.PI * 2, true)
		ctx.fill()
	}

	const css = (col: Rgb, alpha: number): string =>
		`rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`

	const rcol = (): Rgb => {
		const color = p.color(colors[p.floor(p.random(colors.length))])
		return [p.red(color), p.green(color), p.blue(color)]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "rositas",
	})
}

new p5(sketch)
