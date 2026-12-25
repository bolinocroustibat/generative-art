import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { fillPath, fit960, noiseLine } from "../../helpers/stamp.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const sketch = (p: p5) => {
	let seed: number
	let palette: string[] = []
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		palette = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// A new palette of five or six colors drawn from the active one
		colors = palette
		const count = p.floor(p.random(5, 6))
		const picked: string[] = []
		for (let i = 0; i < count; i++) picked.push(rcol())
		colors = picked

		p.push()
		p.background(rcol())
		fit960(p)

		const grid = 40
		const cc = p.floor(300 * p.random(0.8, 1))
		const amp = p.random(8, 10) * 0.4
		forms(cc, grid, amp)
		forms(cc, grid, amp * 0.1)
		forms(cc, grid / 4, amp * 0.1)
		p.pop()
	}

	const forms = (cc: number, grid: number, amp: number): void => {
		const w = 960
		const h = 960
		for (let i = 0; i < cc; i++) {
			let x1 = p.random(w + grid)
			let y1 = p.random(h + grid)
			let x2 =
				x1 + p.random(-450, 450) * p.random(0.5) * p.random(1) * p.random(amp)
			let y2 = y1 + p.random(-450, 450) * p.random(0.5) * p.random(amp)

			x1 -= x1 % grid
			y1 -= y1 % grid
			x2 -= x2 % grid
			y2 -= y2 % grid

			if (p.random(1) < 0.5) {
				x1 -= x1 % (grid * 2)
				y1 -= y1 % (grid * 2)
				x2 -= x2 % (grid * 2)
				y2 -= y2 % (grid * 2)
			}

			const det = 0.001 * p.random(p.random(10)) * 10
			rcol()
			const points = noiseLine(p, x1, y1, x2, y2, det)
			fillPath(ctx, points, rcol())
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "stamp",
	})
}

new p5(sketch)
