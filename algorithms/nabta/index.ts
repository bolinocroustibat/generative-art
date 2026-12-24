import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"
import { paletteRgb, type Rgb, toRgb } from "../../helpers/rgbPalette.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SIZE = 960

type Point = { x: number; y: number; s: number }

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		rgb = toRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		p.resetMatrix()
		const unit = Math.max(p.width, p.height) / SIZE
		p.scale(unit)
		p.translate(-SIZE / 2, -SIZE / 2)

		// Points packed toward the top left corner, snapped to power-of-two grids
		const detSize = p.random(0.008)
		const points: Point[] = []
		for (let i = 0; i < 10000; i++) {
			let x = p.random(SIZE) * p.random(1)
			let y = p.random(SIZE) * p.random(1)
			const s = p.noise(x * detSize, y * detSize) * 2
			const g = 2 ** Math.trunc(p.random(1, 5))
			x -= x % g
			y -= y % g
			let add = true
			for (const other of points) {
				if (p.dist(x, y, other.x - 10, other.y - 10) < 40 * s) {
					add = false
					break
				}
			}
			if (add) points.push({ x: x + 10, y: y + 10, s })
		}

		// Delaunay mesh with colors blended between its corners
		const det = p.random(0.01)
		p.noStroke()
		p.beginShape(p.TRIANGLES)
		for (const tri of triangulatePoints(points)) {
			for (const v of tri) {
				const c = paletteRgb(rgb, p.noise(v.x * det, v.y * det) * 6, 0.4)
				p.fill(c[0], c[1], c[2])
				p.vertex(v.x, v.y)
			}
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nabta",
	})
}

new p5(sketch)
