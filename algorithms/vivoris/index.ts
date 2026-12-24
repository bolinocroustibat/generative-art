import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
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

	const rcol = (): p5.Color =>
		p.color(colors[Math.floor(p.random(colors.length))])

	const css = (c: p5.Color, alpha = 255): string =>
		`rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${alpha / 255})`

	// A wandering noise path from (x1, y1), rotated and stretched to end at (x2, y2)
	const noiseLine = (
		ctx: CanvasRenderingContext2D,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		det: number,
	): void => {
		const lar = Math.trunc(p.dist(x1, y1, x2, y2))
		const desAng = Math.atan2(y2 - y1, x2 - x1)
		let ix = 0
		let iy = 0
		const dx = x1 * 0.002
		const dy = y1 * 0.002
		const points: [number, number][] = [[0, 0]]
		for (let k = 0; k < lar * 1.8; k++) {
			const ang =
				(simplexNoise(dx + seed * 0.02 + ix * det, dy + iy * det) * 2 - 1) *
					Math.PI *
					24 +
				desAng
			ix += Math.cos(ang) * 1.2
			iy += Math.sin(ang) * 1.2
			points.push([ix, iy])
		}
		const last = points[points.length - 1]
		const ang = Math.atan2(last[1], last[0])
		const dis = Math.hypot(last[0], last[1])
		const rot = -ang + desAng
		const cr = Math.cos(rot)
		const sr = Math.sin(rot)
		const m = lar / dis
		ctx.beginPath()
		for (const [px, py] of points) {
			ctx.lineTo(x1 + (px * cr - py * sr) * m, y1 + (px * sr + py * cr) * m)
		}
		ctx.fill()
		ctx.stroke()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		// Unused draws kept so each seed gives the same picture as before
		p.random(1000)
		p.random(0.01)
		p.random(1000)
		p.random(0.01)

		const ctx = p.drawingContext as CanvasRenderingContext2D
		const s = p.max(p.width, p.height) / SPACE
		ctx.save()
		ctx.translate((p.width - SPACE * s) / 2, (p.height - SPACE * s) / 2)
		ctx.scale(s, s)

		// Columns of knots: tangled lines turning around a row of white dots
		const div = Math.trunc(p.random(4, 9))
		const ww = SPACE / div
		rcol()
		const det = p.random(0.08)
		for (let i = 1; i < div; i++) {
			if (p.random(1) < 0.5) {
				rcol()
				p.random(240)
			}
			const xx = ww * i
			const sub = Math.trunc(p.random(SPACE * 0.5) * p.random(1))
			const hh = SPACE / div
			const rot = p.random(0.1)
			for (let k = 0; k < 12; k++) {
				const det2 = p.random(0.0006)
				for (let j = 1; j < sub; j++) {
					const yy = hh * j
					const mult = 0.4
					const ang = p.noise(xx * det, yy * det) * p.TAU * 2 + k * rot
					const x1 = xx + ww * mult * Math.cos(ang)
					const y1 = yy + hh * mult * Math.sin(ang)
					const x2 = xx + ww * mult * Math.cos(ang + Math.PI)
					const y2 = yy + hh * mult * Math.sin(ang + Math.PI)
					ctx.strokeStyle = css(rcol())
					ctx.lineWidth = p.random(0.4, 1.2)
					const fillColor = rcol()
					ctx.fillStyle = css(fillColor, p.random(255 * p.random(1)))
					noiseLine(ctx, x1, y1, x2, y2, det2)

					ctx.fillStyle = "#fff"
					ctx.beginPath()
					ctx.arc(xx, yy, 2.5, 0, p.TAU)
					ctx.fill()
				}
			}
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "vivoris",
	})
}

new p5(sketch)
