import p5 from "p5"
import { createBrushTinter } from "../../helpers/brush2020.ts"
import { loadEye2020 } from "../../helpers/eye2020.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { type Rgb, toRgb } from "../../helpers/rgbPalette.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SIZE = 960

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let eye: HTMLImageElement
	let tint: ReturnType<typeof createBrushTinter>

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		rgb = toRgb(p, await getColorPalette())
		eye = await loadEye2020()
		tint = createBrushTinter([eye], 256)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		const ctx = p.drawingContext as CanvasRenderingContext2D

		// Deep blue vertical gradient
		const sky = ctx.createLinearGradient(0, 0, 0, p.height)
		sky.addColorStop(0, "#020983")
		sky.addColorStop(0.5, "#004CAC")
		sky.addColorStop(1, "#427FBC")
		ctx.fillStyle = sky
		ctx.fillRect(0, 0, p.width, p.height)

		const unit = Math.max(p.width, p.height) / SIZE
		ctx.save()
		ctx.translate((p.width - SIZE * unit) / 2, (p.height - SIZE * unit) / 2)
		ctx.scale(unit, unit)
		// Translucent stains in palette colors
		for (let i = 0; i < 300; i++) {
			const x = p.random(SIZE)
			const y = p.random(SIZE)
			const s = p.random(0.1, 0.8) * p.random(0.2, 1) * 3
			ctx.save()
			ctx.translate(x, y)
			ctx.rotate(p.random(p.TWO_PI))
			const col = rgb[p.floor(p.random(rgb.length))]
			ctx.globalAlpha = (p.random(200) * 0.6) / 255
			const w = eye.width * s
			const h = eye.height * s
			ctx.drawImage(tint(0, col[0], col[1], col[2]), -w / 2, -h / 2, w, h)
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
		algorithmName: "manchis",
	})
}

new p5(sketch)
