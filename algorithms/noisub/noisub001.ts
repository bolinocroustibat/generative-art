import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

const ALGORITHM_NAME = "noisub/noisub001"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(252)
		p.stroke(0)
		p.strokeWeight(1)

		const rects: Rect[] = []

		// 5 square cells across the short side, tiled over the whole canvas
		const cc = 5
		const ss = p.min(p.width, p.height) / cc
		const cols = p.ceil(p.width / ss)
		const rows = p.ceil(p.height / ss)
		const ox = (p.width - cols * ss) / 2
		const oy = (p.height - rows * ss) / 2
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				rects.push({ x: ox + i * ss, y: oy + j * ss, w: ss, h: ss })
			}
		}

		// Split random cells into four; the parent stays and is drawn below its children
		const sub = 1000
		for (let i = 0; i < sub; i++) {
			const r = rects[p.floor(p.random(rects.length))]
			const mw = r.w * 0.5
			const mh = r.w * 0.5
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: mw, h: mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: mh })
		}

		for (const r of rects) {
			p.fill(getRandomColor(p, colors))
			p.rect(r.x + 1, r.y + 1, r.w - 2, r.h - 2)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: ALGORITHM_NAME,
	})
}

new p5(sketch)
