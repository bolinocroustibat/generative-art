import p5 from "p5"
import { createBrushTinter } from "../../helpers/brush2020.ts"
import { loadEye2020 } from "../../helpers/eye2020.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { paletteRgb, type Rgb, toRgb } from "../../helpers/rgbPalette.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SIZE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgb: Rgb[] = []
	let eye: HTMLImageElement
	let tint: ReturnType<typeof createBrushTinter>

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		rgb = toRgb(p, colors)
		eye = await loadEye2020()
		tint = createBrushTinter([eye], 256)
		seed = p.floor(p.random(999999))
		generate()
	}

	// Colors are rounded so tinted stains can be reused
	const q = (v: number): number => Math.round(v / 4) * 4

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(colors[p.floor(p.random(colors.length))])
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const unit = Math.max(p.width, p.height) / SIZE
		ctx.save()
		ctx.translate((p.width - SIZE * unit) / 2, (p.height - SIZE * unit) / 2)
		ctx.scale(unit, unit)

		// Worms of stains wandering along a noise heading, swelling then shrinking
		for (let i = 0; i < 120; i++) {
			let x = p.random(SIZE)
			let y = p.random(SIZE)
			x -= x % 20
			y -= y % 20
			let s = p.random(0.1, 0.8) * p.random(0.6, 1) * p.random(0.2, 1) * 1.6
			s *= p.random(1.0, 1.5)
			p.random(p.TWO_PI)
			p.random(-0.05, 0.05)
			p.random(0.9999, 1.0001)
			const ic = p.random(rgb.length)
			const dc =
				p.random(0.2) * p.random(1) * p.random(0.6, 1) * p.random(0.2, 1)
			const cc = Math.trunc(p.random(100, 500) * p.random(1))
			const aa = p.random(p.TWO_PI)
			const vel = p.random(2)
			const detAng = p.random(0.006)
			const desAng = p.random(100)
			ctx.globalAlpha = p.random(200, 256) / 255
			for (let k = 0; k < cc; k++) {
				const v = k / (cc - 1)
				const ang = p.noise(desAng + k * detAng, i) * p.TWO_PI * 2
				const amp = Math.sin(v * Math.PI) ** 0.1
				const ww = eye.width * s * amp
				const hh = eye.height * s * amp
				ctx.save()
				ctx.translate(x, y)
				ctx.rotate(ang + aa)
				const sc = 1 + p.random(-0.01, 0.01)
				ctx.scale(sc, sc)
				const col = paletteRgb(rgb, ic + dc * k, 0.6)
				ctx.drawImage(
					tint(0, q(col[0]), q(col[1]), q(col[2])),
					-ww / 2,
					-hh / 2,
					ww,
					hh,
				)
				ctx.restore()
				x += Math.cos(ang) * vel
				y += Math.sin(ang) * vel
			}
		}
		ctx.restore()
		ctx.globalAlpha = 1
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "manchist",
	})
}

new p5(sketch)
