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

// A field of leaf scraps, denser and larger toward the bottom, crossed by a few long
// curling trails of ellipses. Drawn in a 960 x 960 space on the 2D canvas, scaled to cover.
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgb: Rgb[] = []

	p.setup = async (): Promise<void> => {
		seed = p.floor(p.random(999999))
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		rgb = paletteToRgb(p, colors)
		generate()
	}

	const rcol = (): string => colors[Math.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())
		detH = p.random(0.0005)
		done = 0
		;(p.drawingContext as CanvasRenderingContext2D).canvas.dataset.done =
			"false"
		p.loop()
	}

	// Drawn over several frames: 120000 scraps are too many for one
	let detH = 0
	let done = 0
	const TOTAL = 120000
	const PER_FRAME = 8000

	// Scrap of a circle: about a fifth of its rim points, joined into a polygon
	const hoja = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		s: number,
	): void => {
		const res = Math.trunc(s * Math.PI * 3)
		const da = (Math.PI * 2) / res
		const r = s * 0.5
		ctx.beginPath()
		for (let i = 0; i < res; i++) {
			if (p.random(1) < 0.8) continue
			const a = da * i
			ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r)
		}
		ctx.fill()
	}

	p.draw = (): void => {
		if (rgb.length === 0 || done >= TOTAL) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const s0 = Math.max(p.width, p.height) / SPACE
		ctx.save()
		ctx.translate((p.width - SPACE * s0) / 2, (p.height - SPACE * s0) / 2)
		ctx.scale(s0, s0)
		const end = Math.min(TOTAL, done + PER_FRAME)
		for (; done < end; done++) {
			let x = p.random(1) * SPACE
			const vy = p.noise(x * detH) * 0.2 + p.random(1) * p.random(1)
			let y = SPACE * vy
			let s = 16 * vy ** 2.6
			ctx.fillStyle = rcol()
			hoja(ctx, x, y, 0.5 + s)

			if (p.random(1) < 0.0005) {
				const dm = p.random(0.03)
				let ang = -p.noise(x * dm, y * dm) - Math.PI * 0.35
				const amp = p.random(0.3, 2.5) * 2
				const detCol = p.random(0.003)
				const v = p.random(0.9, 1) * (0.5 + vy * 0.5)
				for (let j = 0; j < 2000; j++) {
					ang += (p.noise(x * dm, y * dm) * 0.1 - 0.05) * 0.06
					x += Math.cos(ang) * v
					y += Math.sin(ang) * v
					ctx.fillStyle = rgbaString(
						gradientColor(rgb, j * v * detCol, 0.6),
						250,
					)
					ctx.beginPath()
					ctx.ellipse(x, y, s * 2.5 * amp, s * 1.5 * amp, 0, 0, Math.PI * 2)
					ctx.fill()
					s *= 0.998
				}
			}
		}
		ctx.restore()
		if (done >= TOTAL) {
			ctx.canvas.dataset.done = "true"
			p.noLoop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "triste",
	})
}

new p5(sketch)
