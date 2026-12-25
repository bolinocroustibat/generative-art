import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	COLUMNS,
	type FormPoint,
	fitSpace,
	getRgb,
	hexToRgb,
	lerpRgb,
	PointSet,
	pickOfFour,
	type RGB,
	ROWS,
	SPACE,
	tilesUrl,
} from "./formsTiles.ts"

// Dense small shapes whose colors and angles follow a noise field.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let sheet: p5.Image | undefined

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		sheet = await p.loadImage(tilesUrl)
		seed = p.floor(p.random(999999))
		generate()
	}

	let points: FormPoint[] = []
	let next = 0
	let des = 0
	let det = 0
	const PER_FRAME = 4000

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.noiseDetail(4, 0.5)
		p.background(0)

		des = p.random(10000)
		det = p.random(0.06, 0.012) * 0.8
		const set = new PointSet(0, 120)
		for (let i = 0; i < 50000; i++) {
			const x = p.random(SPACE)
			const y = p.random(SPACE * p.pow(p.random(0, 1), 0.7))
			const s =
				p.noise(des + x * det, des + y * det) * 120 * p.map(y, 0, SPACE, 0.6, 1)
			set.add(x, y, s)
		}
		points = set.points

		p.noiseDetail(2, 0.5)
		des = p.random(1000)
		det = p.random(0.008)
		next = 0
		;(
			(p.drawingContext as WebGL2RenderingContext).canvas as HTMLCanvasElement
		).dataset.done = "false"
		p.loop()
	}

	// Shapes are drawn a few thousand per frame, tinted on the GPU.
	p.draw = (): void => {
		if (!sheet || next >= points.length) return
		const n = colors.length
		const rgb: RGB[] = colors.map(hexToRgb)
		const ts = sheet.width / COLUMNS
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		fitSpace(p)
		const end = Math.min(points.length, next + PER_FRAME)
		for (; next < end; next++) {
			const pt = points[next]
			const index = p.floor(p.random(COLUMNS * ROWS))
			const { x, y } = pt
			const s = pt.s * 0.2
			const c = [0, 10, 50, 90].map((z) => {
				const g = p.random(256)
				return lerpRgb(
					getRgb(rgb, p.noise(des + x * det, des + y * det, z) * n),
					[g, g, g],
					p.random(1),
				)
			})
			const col = pickOfFour(p, c)
			const a = p.noise(des + x * det, des + y * det) * p.TWO_PI * 2
			const w = s * 0.4
			const h = s * p.random(4, 6)
			p.tint(col[0], col[1], col[2], 180)
			p.push()
			p.translate(x, y)
			p.rotate(a)
			p.image(
				sheet,
				-w / 2,
				-h / 2,
				w,
				h,
				(index % COLUMNS) * ts,
				Math.floor(index / COLUMNS) * ts,
				ts,
				ts,
			)
			p.pop()
		}
		p.pop()
		if (next >= points.length) {
			p.noLoop()
			;(
				(p.drawingContext as WebGL2RenderingContext).canvas as HTMLCanvasElement
			).dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "forms/forms003",
	})
}

new p5(sketch)
