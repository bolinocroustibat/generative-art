import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	drawDisc,
	drawMosaicTriangles,
	drawShadowRect,
	randomPaletteColor,
	subdivideRects,
} from "../../helpers/rectMosaic2019.ts"

// Quad-subdivided rectangles with near-invisible outlines, shaded and covered by a triangulated mosaic.
// Drawn in a 960 x 960 space, scaled to cover the canvas.
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(randomPaletteColor(p, colors))

		const scale = p.max(p.width, p.height) / SPACE
		p.push()
		p.scale(scale)
		p.translate(-SPACE / 2, -SPACE / 2)

		const rects = subdivideRects(p, { x: 0, y: 0, w: SPACE, h: SPACE }, 100)
		const points: { x: number; y: number }[] = []
		p.stroke(0, 2)
		p.strokeWeight(0.6)
		for (const r of rects) {
			p.fill(randomPaletteColor(p, colors))
			p.rect(r.x, r.y, r.w, r.h)
			drawShadowRect(p, r, randomPaletteColor(p, colors))
			const s = p.min(r.w, r.h) * 0.05
			p.fill(randomPaletteColor(p, colors))
			drawDisc(p, r.x + r.w * 0.5, r.y + r.h * 0.5, s)
			points.push({ x: r.x + r.w * 0.5, y: r.y + r.h * 0.5 })
		}

		drawMosaicTriangles(p, colors, points)

		for (const pt of points) {
			p.fill(randomPaletteColor(p, colors))
			drawDisc(p, pt.x, pt.y, 3)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mosaic002",
	})
}

new p5(sketch)
