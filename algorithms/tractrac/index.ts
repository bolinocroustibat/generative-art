import p5 from "p5"
import { createBrushTinter } from "../../helpers/brush2020.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { toRgb } from "../../helpers/rgbPalette.ts"
import eyeUrl from "./eye.png?url"

// Translucent tinted stains scattered and rotated over a light gray ground.
// Drawn in a 960 x 960 space on the 2D canvas, scaled to cover.
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let eye: HTMLImageElement
	let tint: (
		index: number,
		r: number,
		g: number,
		b: number,
	) => HTMLCanvasElement

	p.setup = async (): Promise<void> => {
		seed = p.floor(p.random(999999))
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		eye = new Image()
		eye.src = eyeUrl
		await eye.decode()
		tint = createBrushTinter([eye], 512)
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(204)
		const rgb = toRgb(p, colors)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const s0 = Math.max(p.width, p.height) / SPACE
		ctx.save()
		ctx.translate((p.width - SPACE * s0) / 2, (p.height - SPACE * s0) / 2)
		ctx.scale(s0, s0)
		for (let i = 0; i < 300; i++) {
			const x = p.random(SPACE)
			const y = p.random(SPACE)
			const s = p.random(0.8) * p.random(0.2, 1)
			const rot = p.random(Math.PI * 2)
			const c = rgb[Math.floor(p.random(rgb.length))]
			ctx.globalAlpha = p.random(200) / 255
			ctx.save()
			ctx.translate(x, y)
			ctx.rotate(rot)
			const w = eye.width * s
			const h = eye.height * s
			ctx.drawImage(tint(0, c[0], c[1], c[2]), -w / 2, -h / 2, w, h)
			ctx.restore()
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tractrac",
	})
}

new p5(sketch)
