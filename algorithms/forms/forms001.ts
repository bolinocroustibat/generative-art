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

// Tall tinted shapes scattered from the top, sized by noise.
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
		p.noiseDetail(4, 0.5)
		p.background(0)
		p.push()
		fitSpace(p)

		const des = p.random(10000)
		const det = p.random(0.06, 0.012) * 0.8
		const points = new PointSet(0, 120)
		for (let i = 0; i < 3000; i++) {
			const x = p.random(SPACE)
			const y = p.random(SPACE * p.pow(p.random(0, 1), 0.7))
			const s =
				p.noise(des + x * det, des + y * det) * 120 * p.map(y, 0, SPACE, 0.6, 1)
			points.add(x, y, s)
		}

		p.noiseDetail(2, 0.5)
		const c = [0, 1, 2, 3].map(() =>
			p.lerpColor(rcol(p, colors), p.color(p.random(256)), p.random(1)),
		)
		const choices = [c[0], c[1], c[3], c[3]]
		for (const pt of points.points) {
			const index = p.floor(p.random(tiles.length))
			const col = pickOfFour(p, choices)
			drawTile(p, tiles, index, col, 180, pt.x, pt.y, 0, pt.s * 0.4, pt.s * 8)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "forms/forms001",
	})
}

new p5(sketch)
