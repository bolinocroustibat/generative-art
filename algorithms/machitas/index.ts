import p5 from "p5"
import { createBrushTinter, loadBrushes2020 } from "../../helpers/brush2020.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	mixRgb,
	paletteRgb,
	type Rgb,
	toRgb,
} from "../../helpers/rgbPalette.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SIZE = 960
const WHITE: Rgb = [255, 255, 255]
// Colors are rounded to this step so tinted brushes can be reused
const COLOR_STEP = 4

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let tint: ReturnType<typeof createBrushTinter>

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		rgb = toRgb(p, await getColorPalette())
		tint = createBrushTinter(await loadBrushes2020(), 512)
		seed = p.floor(p.random(999999))
		generate()
	}

	const q = (v: number): number => Math.round(v / COLOR_STEP) * COLOR_STEP

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		const detAng = p.random(0.0001)
		const desAng = p.random(10000)
		const detCol = p.random(0.001)
		const desCol = p.random(10000)

		const unit = Math.max(p.width, p.height) / SIZE
		ctx.save()
		ctx.translate((p.width - SIZE * unit) / 2, (p.height - SIZE * unit) / 2)
		ctx.scale(unit, unit)
		// Large pale smears oriented by a slow noise field
		for (let i = 0; i < 2000; i++) {
			const xx = p.random(SIZE)
			const yy = p.random(SIZE)
			const ww = p.random(4, 12) * p.random(1)
			p.random(20)
			p.random(1)
			const hh = ww * p.random(0.1, 0.3)
			let col = paletteRgb(
				rgb,
				p.noise(desCol + xx * detCol, desCol + yy * detCol) * rgb.length * 2,
				0.6,
			)
			col = mixRgb(col, WHITE, p.random(0.5, 1))
			const brig = Math.max(col[0], col[1], col[2]) / 255
			ctx.globalAlpha = (p.random(255) * p.random(1)) / 255
			ctx.save()
			ctx.translate(xx + p.random(-2, 2), yy + p.random(-2, 2))
			ctx.rotate(
				p.noise(desAng + xx * detAng, desAng + yy * detAng) * p.TWO_PI * 10 +
					brig * 8,
			)
			let sca = 2 + brig + p.random(2)
			sca *= 16
			const w = ww * sca
			const h = hh * sca
			const brush = tint(
				Math.trunc(p.random(4)),
				q(col[0]),
				q(col[1]),
				q(col[2]),
			)
			ctx.drawImage(brush, -w / 2, -h / 2, w, h)
			ctx.restore()
		}
		ctx.restore()
		ctx.globalAlpha = 1
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "machitas",
	})
}

new p5(sketch)
