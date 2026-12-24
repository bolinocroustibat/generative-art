import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// Drawn in a 960 x 960 space, fitted to the canvas
const SPACE = 960
// Largest spacing between two points, used as the cell of the lookup grid
const CELL = 12

type Point = { x: number; y: number; z: number }

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		rgb = paletteToRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.noiseSeed(seed)
		p.randomSeed(seed)
		p.background(0)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.save()
		const sc = p.min(p.width, p.height) / SPACE
		ctx.translate((p.width - SPACE * sc) / 2, (p.height - SPACE * sc) / 2)
		ctx.scale(sc, sc)

		// Packed points whose spacing follows two noise fields
		const detSize = p.random(0.01) * p.random(1)
		const detDis = p.random(0.01)
		const points: Point[] = []
		const grid = new Map<string, Point[]>()
		for (let i = 0; i < 60000; i++) {
			const x = SPACE * p.random(0.1, 0.9)
			const y = SPACE * p.random(0.1, 0.9)
			const s =
				1 + p.noise(x * detSize, y * detSize) ** 2 * 5 * p.random(0.8, 1)
			const spread = (0.7 + p.noise(x * detDis, y * detDis) * 0.5) * 0.8
			const gx = Math.floor(x / CELL)
			const gy = Math.floor(y / CELL)
			let add = true
			for (let ox = -1; ox <= 1 && add; ox++) {
				for (let oy = -1; oy <= 1 && add; oy++) {
					for (const o of grid.get(`${gx + ox},${gy + oy}`) ?? []) {
						if (Math.hypot(x - o.x, y - o.y) < (s + o.z) * spread) {
							add = false
							break
						}
					}
				}
			}
			if (add) {
				const pt = { x, y, z: s }
				points.push(pt)
				const key = `${gx},${gy}`
				const cell = grid.get(key)
				if (cell) cell.push(pt)
				else grid.set(key, [pt])
			}
		}

		// A short stroke from each point, its angle and color from noise
		const detAng = p.random(0.001)
		ctx.lineWidth = 1
		for (const pt of points) {
			const a = p.noise(pt.x * detAng, pt.y * detAng) * p.TWO_PI * 2
			const a2 = p.noise(a * 0.8, pt.x * detAng, pt.y * detAng) * p.TWO_PI * 2
			const x = pt.x + Math.cos(a) * 3 + p.random(-1, 1)
			const y = pt.y + Math.sin(a) * 3 + p.random(-1, 1)
			const c = gradientColor(
				rgb,
				a2 + a * 0.1 + p.random(1) * p.random(1),
				0.6,
			)
			ctx.strokeStyle = `rgba(${c[0] | 0},${c[1] | 0},${c[2] | 0},0.47)`
			ctx.beginPath()
			ctx.moveTo(x, y)
			ctx.lineTo(x + Math.cos(a2) * pt.z * 6, y + Math.sin(a2) * pt.z * 6)
			ctx.stroke()
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "scicirgold",
	})
}

new p5(sketch)
