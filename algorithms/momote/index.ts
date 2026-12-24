import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	drawDisc,
	drawMosaicTriangles,
	randomPaletteColor,
	subdivideRects,
	withAlpha,
} from "../../helpers/rectMosaic2019.ts"

// Triangulated mosaic over quad-subdivided rectangles, turned 45 degrees and zoomed in.
// Drawn in a 960 x 960 space, scaled to the canvas.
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
		p.background(204)

		const depth = p.max(p.width, p.height) * 10
		p.ortho(
			-p.width / 2,
			p.width / 2,
			-p.height / 2,
			p.height / 2,
			-depth,
			depth,
		)
		p.push()
		p.rotateZ(p.PI * 0.25)
		p.scale(((1.8 + p.random(0.2)) * p.max(p.width, p.height)) / SPACE)

		const rects = subdivideRects(
			p,
			{ x: -SPACE * 0.5, y: -SPACE * 0.5, w: SPACE, h: SPACE },
			100,
		)
		const points: { x: number; y: number }[] = []
		for (const r of rects) {
			// keeps the random sequence of the color picks of each rectangle
			randomPaletteColor(p, colors)
			randomPaletteColor(p, colors)
			randomPaletteColor(p, colors)
			points.push({ x: r.x + r.w * 0.5, y: r.y + r.h * 0.5 })
		}

		drawMosaicTriangles(p, colors, points, { alpha: 220, weight: 0.2 })

		for (const r of rects) {
			p.fill(withAlpha(p, randomPaletteColor(p, colors), 40))
			p.rect(r.x, r.y, r.w, r.h)
			p.fill(randomPaletteColor(p, colors))
			drawDisc(p, r.x, r.y, r.w * 0.2, r.h * 0.2)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "momote",
	})
}

new p5(sketch)
