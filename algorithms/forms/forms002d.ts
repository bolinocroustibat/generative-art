import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	drawTile,
	fitSpace,
	loadTiles,
	PointSet,
	pickOfFour,
	rcol,
	SPACE,
	type Tile,
} from "./formsTiles.ts"

// Overlapping squares, each filled with small rotated shapes in patches of noise.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let tiles: Tile[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		tiles = await loadTiles()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		p.push()
		fitSpace(p)
		p.translate(SPACE * 0.5, SPACE * 0.5)
		p.scale(0.84)
		p.translate(-SPACE * 0.5, -SPACE * 0.5)

		const rects: [number, number, number][] = [[0, 0, SPACE]]
		for (const f of [0.4, 0.6, 0.2]) {
			const ss = SPACE * f
			rects.push([p.random(SPACE - ss), p.random(SPACE - ss), ss])
		}
		for (const [x, y, s] of rects) rectPaint(x, y, s, s)
		p.pop()
	}

	const rectPaint = (x: number, y: number, w: number, h: number): void => {
		p.noiseDetail(4, 0.5)
		const des = p.random(10000)
		const det = p.random(0.06, 0.012) * 1.8
		const des2 = p.random(10000)
		const det2 = p.random(0.06, 0.012) * 0.2
		const des3 = p.random(10000)
		const det3 = p.random(0.01, 0.012) * 0.04
		p.random(10000)
		p.random(0.06, 0.012)

		const cc = p.int((w * h) / 26)
		const points = new PointSet(0.01, 120)
		for (let i = 0; i < cc; i++) {
			const xx = x + p.random(w)
			const yy = y + p.random(h * p.pow(p.random(0, 1), 0.9))
			let md = p.noise(des2 + xx * det2, des2 + yy * det2) * 0.8 + 0.2
			md *= p.pow(
				p.constrain(p.noise(des3 + xx * det3, des3 + yy * det3) * 3 - 1, 0, 1),
				1.8,
			)
			const s = 120 * p.noise(des + xx * det, des + yy * det) * md
			points.add(xx, yy, s)
		}

		const c = [0, 1, 2, 3].map(() =>
			p.lerpColor(
				rcol(p, colors),
				p.color(p.random(256)),
				p.random(1) * p.random(0.5, 1),
			),
		)
		for (const pt of points.points) {
			const index = p.floor(p.random(tiles.length))
			const s = pt.s * 0.18
			const col = pickOfFour(p, c)
			const a = p.random(p.TWO_PI)
			drawTile(p, tiles, index, col, 180, pt.x, pt.y, a, s * 0.4, s * 8)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "forms/forms002d",
	})
}

new p5(sketch)
