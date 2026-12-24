import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { startPptt } from "../../helpers/pptt.ts"
import { type Rgb, toRgb } from "../../helpers/rgbPalette.ts"

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let step: ((budgetMs: number) => boolean) | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		rgb = toRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const cc = Math.floor(p.random(20, 40)) * 5
		const osc1 = Math.floor(p.random(10, 40) * p.random(1))
		const osc2 = Math.floor(p.random(10, 60))
		const amp = p.random(20, 80) * 0.4
		setDone("false")
		step = startPptt(p, rgb, {
			cc,
			osc1,
			osc2,
			amp,
			rot: p.random(10) * p.random(0.4, 1),
			stripMargin: 40,
			lengthMargin: 200,
			colorAt: (i, y) => i + 40 + (y * 5) / 960,
			colorAlongStrip: true,
		})
	}

	const setDone = (value: string): void => {
		;(p.drawingContext as CanvasRenderingContext2D).canvas.dataset.done = value
	}

	// Strips are drawn over several frames
	p.draw = (): void => {
		if (!step) return
		if (step(40)) {
			step = null
			setDone("true")
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pptt03",
	})
}

new p5(sketch)
