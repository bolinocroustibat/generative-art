import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background("#EDBFB7")

		// The Processing sketch was 960 px wide: its 1 px gaps scale with the canvas
		const unit = p.min(p.width, p.height) / 960

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		const sub = p.floor(p.random(200))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const nw = r.w * p.random(0.2, 0.8)
			const nh = r.h * p.random(0.2, 0.8)
			if (nw > 2 * unit && nh > 2 * unit) {
				rects.push({ x: r.x, y: r.y, w: nw, h: nh })
				rects.push({ x: r.x + nw, y: r.y, w: r.w - nw, h: nh })
				rects.push({ x: r.x + nw, y: r.y + nh, w: r.w - nw, h: r.h - nh })
				rects.push({ x: r.x, y: r.y + nh, w: nw, h: r.h - nh })
				rects.splice(ind, 1)
			}
		}

		p.noStroke()
		for (const r of rects) {
			p.fill(getRandomColor(p, colors))
			p.rect(r.x + unit, r.y + unit, r.w - 2 * unit, r.h - 2 * unit)
			p.fill(getRandomColor(p, colors))
			p.rect(r.x + r.w * 0.5 - unit, r.y + r.h * 0.5 - unit, 2 * unit, 2 * unit)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "qudis",
	})
}

new p5(sketch)
