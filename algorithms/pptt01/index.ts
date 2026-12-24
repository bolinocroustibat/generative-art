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
		setDone("false")
		step = startPptt(p, rgb, {
			cc: Math.floor(p.random(2, 6)) * 5,
			osc1: Math.floor(p.random(1, 50)),
			osc2: Math.floor(p.random(1, 50)),
			amp: p.random(5, 80),
			rot: 0,
			stripMargin: 10,
			lengthMargin: 100,
			colorAt: (i) => i + 10,
			colorAlongStrip: false,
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
		algorithmName: "pptt01",
	})
}

new p5(sketch)
