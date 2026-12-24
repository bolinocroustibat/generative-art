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

	// A thousand overlapping triangles whose corners drift along noise
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.clear()
		p.background(200)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const w = p.width
		const h = p.height
		const det = p.random(0.1) * p.random(p.random(1))
		const desCol = p.random(0.1)
		const n = (x: number, y: number): number => p.noise(x, y) * 2 - 0.5
		for (let i = 0; i < 1000; i++) {
			const d = i * det
			ctx.fillStyle = rgbaString(gradientColor(rgb, i * desCol, 1.8))
			ctx.beginPath()
			ctx.moveTo(n(d, d) * w, n(d + 500, d) * h)
			ctx.lineTo(n(d, d + 200) * w, n(d, d) * h)
			ctx.lineTo(n(d, d + 500) * w, n(d + 200, d) * h)
			ctx.closePath()
			ctx.fill()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tristris",
	})
}

new p5(sketch)
