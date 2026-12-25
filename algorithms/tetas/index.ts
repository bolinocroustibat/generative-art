import p5 from "p5"
import brush02 from "../../data/images/brush/brush02b.png?url"
import brush01 from "../../data/images/eye2020/eye1.png?url"
import { createBrushTinter } from "../../helpers/brush2020.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

const loadBrushes = (): Promise<HTMLImageElement[]> =>
	Promise.all(
		[brush01, brush02].map(async (url) => {
			const img = new Image()
			img.src = url
			await img.decode()
			return img
		}),
	)

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let tinted: ReturnType<typeof createBrushTinter>

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		tinted = createBrushTinter(await loadBrushes(), 512)
		seed = p.floor(p.random(999999))
		generate()
	}

	// A thousand faint colored brush blots added on black
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.save()
		const sc = p.max(p.width, p.height) / SPACE
		ctx.translate((p.width - SPACE * sc) / 2, (p.height - SPACE * sc) / 2)
		ctx.scale(sc, sc)
		ctx.globalCompositeOperation = "lighter"
		for (let k = 0; k < 5; k++) p.random(1)
		for (let i = 0; i < 1000; i++) {
			const x = p.random(SPACE)
			const y = p.random(SPACE)
			const s = SPACE * p.random(0.1, 0.2) * 3 * p.random(0.4, 1)
			const c = getRandomColor(p, colors)
			ctx.globalAlpha = (p.random(80) * p.random(1)) / 255
			p.random(1)
			const index = p.floor(p.random(2))
			ctx.drawImage(
				tinted(index, p.red(c), p.green(c), p.blue(c)),
				x - s / 2,
				y - s / 2,
				s,
				s,
			)
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tetas",
	})
}

new p5(sketch)
