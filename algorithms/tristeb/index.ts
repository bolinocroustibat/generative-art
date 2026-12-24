import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"
import { rgbaString } from "../../helpers/rgbPalette.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		rgb = paletteToRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => rgb[p.floor(p.random(rgb.length))]

	const ellipse = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		w: number,
		h: number,
		fill: string | null,
		stroke: string | null,
		rotation = 0,
	): void => {
		ctx.beginPath()
		ctx.ellipse(
			x,
			y,
			Math.abs(w) / 2,
			Math.abs(h) / 2,
			rotation,
			0,
			Math.PI * 2,
		)
		if (fill) {
			ctx.fillStyle = fill
			ctx.fill()
		}
		if (stroke) {
			ctx.strokeStyle = stroke
			ctx.stroke()
		}
	}

	// Ragged disc: a polygon that skips about half of its vertices
	const hoja = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		s: number,
	): void => {
		const res = Math.trunc(s * p.PI * 2)
		const da = p.TWO_PI / res
		const r = s * 0.5
		ctx.beginPath()
		for (let i = 0; i < res; i++) {
			const a = da * i
			if (p.random(1) < 0.5) continue
			ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
		}
		ctx.closePath()
		ctx.fill()
	}

	// Nested ovals with eyes hanging off their rims
	const form = (
		ctx: CanvasRenderingContext2D,
		cx: number,
		cy: number,
		size: number,
	): void => {
		const count = 24
		let amp = p.random(1, p.random(1, 2.6))
		const ma = p.random(0.98, 1.02)
		for (let i = 1; i <= count; i++) {
			const v1 = 1 - i / count
			const s = size * (1 - v1) ** 0.8
			const strokeCol = `rgba(255,255,255,${(p.random(220) * p.random(0.6, 1)) / 255})`
			const fillCol = rgbaString(rcol(), p.random(250, 255))
			const w = s * v1 * amp
			const h = s
			const ay = cy
			ellipse(ctx, cx, ay, w, h, fillCol, strokeCol)
			if (p.random(1) < 0.5) {
				const ss = Math.min(w, h)
				const ra = p.random(p.TWO_PI)
				const xx = cx + Math.cos(ra) * w * 0.5
				const yy = ay + Math.sin(ra) * h * 0.5
				ellipse(ctx, xx, yy, ss, ss, fillCol, strokeCol)
				ellipse(ctx, xx, yy, ss * 0.02, ss * 0.02, rgbaString(rcol()), null)
				amp *= ma
				const aaa = Math.atan2(yy - cy, xx - cx)
				const sss = ss * 0.25
				const x2 = xx + Math.cos(aaa) * sss
				const y2 = yy + Math.sin(aaa) * sss
				const white60 = "rgba(255,255,255,0.235)"
				ctx.strokeStyle = white60
				ctx.beginPath()
				ctx.moveTo(xx, yy)
				ctx.lineTo(x2, y2)
				ctx.stroke()
				ellipse(ctx, x2, y2, ss * 0.4, ss * 0.4, fillCol, white60)
				ellipse(ctx, x2, y2, ss * 0.3, ss * 0.3, "#000", null)
			}
		}
	}

	let step = 0
	const canvasData = (): DOMStringMap =>
		(p.drawingContext as CanvasRenderingContext2D).canvas.dataset
	let detH = 0

	const beginSpace = (ctx: CanvasRenderingContext2D): void => {
		const sc = p.max(p.width, p.height) / SPACE
		ctx.save()
		ctx.translate((p.width - SPACE * sc) / 2, (p.height - SPACE * sc) / 2)
		ctx.scale(sc, sc)
	}

	// Drawn over several frames: 1200 discs, some of them trailing oval petals
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#FFB0D0")
		detH = p.random(0.0005)
		step = 0
		canvasData().done = "false"
		p.loop()
	}

	p.draw = (): void => {
		if (canvasData().done !== "false") return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		beginSpace(ctx)
		ctx.lineWidth = 0.6
		const end = Math.min(step + 60, 1200)
		for (; step < end; step++) {
			let x = p.random(1) * SPACE
			const vy = p.noise(x * detH) * 0.2 + p.random(1.2) * p.random(1)
			let y = SPACE * vy
			let s = 24 * vy ** 2.8 * p.random(0.8, 1.8)
			ctx.fillStyle = rgbaString(rcol())
			hoja(ctx, x, y, 0.5 + s)

			if (p.random(1) < 0.1) {
				// A trail of oval petals flowing up along the noise field
				const dm = 0.025 * 0.2
				let ang = -p.noise(x * dm, y * dm) - p.HALF_PI * 0.7
				const amp = p.random(0.3, 2.5) * 0.6
				const detCol = p.random(0.02) * 0.3
				const desCol = p.noise(x * detCol, y * detCol) * 10
				const v = p.random(0.9, 1) * (0.2 + vy * 0.8) * 0.6
				const rep = Math.trunc(p.random(1000, 2000) * 1.4)
				const osc = p.random(2, 3) * 0.6
				for (let j = 0; j < rep; j++) {
					const noi = p.noise(x * dm, y * dm)
					ang += (noi * 0.1 - 0.05) * 0.08
					x += Math.cos(ang) * v
					y += Math.sin(ang) * v
					const fill = rgbaString(
						gradientColor(rgb, j * v * detCol + desCol + ang + noi * 20, 0.9),
						250,
					)
					const stroke = `rgba(255,255,255,${((Math.cos(j * osc) * 40 + 40 + p.random(8)) * 0.6) / 255})`
					const ss = s * 10 * (amp + 0.5 + Math.cos(j * 0.03) * 0.05)
					ellipse(
						ctx,
						x,
						y,
						ss,
						ss * (0.6 + vy * 0.4),
						fill,
						stroke,
						ang + p.HALF_PI,
					)
					s *= 0.998
				}
			}
		}
		if (step >= 1200) {
			const ss = SPACE * 0.3
			ctx.lineWidth = 0.8
			ctx.translate(SPACE * 0.5, SPACE * 0.5)
			ctx.rotate(p.HALF_PI)
			form(ctx, 0, 0, ss * 3)
			ctx.rotate(p.HALF_PI)
			form(ctx, 0, 0, ss * 2)
			canvasData().done = "true"
			p.noLoop()
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tristeb",
	})
}

new p5(sketch)
