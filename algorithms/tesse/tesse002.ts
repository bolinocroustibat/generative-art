import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { createLine, type Point } from "../../helpers/tesse.ts"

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

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// Stroke sizes are drawn for a 960 px canvas, scaled to the canvas
	const unit = (): number => p.min(p.width, p.height) / 960

	// Checkerboard of light and white tiles with wobbly noise-walk edges
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())

		const sw = p.floor(p.random(8, 20))
		const ww = p.width / sw
		const sh = p.floor(p.random(8, 20))
		const hh = p.height / sh

		p.random(1000)
		p.random(0.008)

		p.noiseDetail(2, 0.5)
		const opts = { detMax: 0.2, ampMin: 0.2, ampMul: 10.2 }
		const line1 = createLine(p, 0, 0, ww, 0, 80, opts)
		const line2 = createLine(p, 0, 0, 0, hh, 80, opts)

		p.stroke(0, 220)
		p.strokeWeight(unit())
		for (let j = -2; j < sh + 2; j++) {
			for (let i = -2; i < sw + 2; i++) {
				const x = (i + 0.5) * ww
				const y = (j + 0.5) * hh
				p.fill(210 + ((i + 2 + (j + 2)) % 2) * 50)
				drawMosaic(x, y, ww, hh, line1, line2)
			}
		}
	}

	// Cell outlined by the horizontal line on top and bottom and the vertical line on both sides
	const drawMosaic = (
		cx: number,
		cy: number,
		w: number,
		h: number,
		line1: Point[],
		line2: Point[],
	): void => {
		const x = cx - w * 0.5
		const y = cy - h * 0.5
		p.beginShape()
		for (const q of line1) p.vertex(x + q.x, y + q.y)
		for (const q of line2) p.vertex(x + q.x + w, y + q.y)
		for (let i = line1.length - 1; i >= 0; i--)
			p.vertex(x + line1[i].x, y + line1[i].y + h)
		for (let i = line2.length - 1; i >= 0; i--)
			p.vertex(x + line2[i].x, y + line2[i].y)
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tesse/tesse002",
	})
}

new p5(sketch)
