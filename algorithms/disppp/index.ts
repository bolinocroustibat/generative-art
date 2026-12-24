import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas
const SPACE = 960
// Largest disc diameter, also the side of a cell of the lookup grid
const CELL = 24

const sketch = (p: p5) => {
	let seed: number
	let colors: string[]
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)

		const scale = Math.min(p.width, p.height) / SPACE
		ctx.save()
		ctx.translate((p.width - SPACE * scale) / 2, (p.height - SPACE * scale) / 2)
		ctx.scale(scale, scale)

		// Dart throwing: discs sized by noise, kept when they overlap no other disc
		const cols = Math.ceil(SPACE / CELL) + 1
		const grid: number[][][] = Array.from({ length: cols * cols }, () => [])
		const points: number[][] = []
		const det = p.random(0.02)
		for (let i = 0; i < 1000000; i++) {
			const x = p.random(SPACE)
			const y = p.random(SPACE)
			const s = (3 + p.noise(x * det, y * det) ** 1.5 * 45) * 0.5
			const gx = Math.floor(x / CELL)
			const gy = Math.floor(y / CELL)
			let add = true
			search: for (
				let j = Math.max(0, gy - 1);
				j <= Math.min(cols - 1, gy + 1);
				j++
			) {
				for (
					let k = Math.max(0, gx - 1);
					k <= Math.min(cols - 1, gx + 1);
					k++
				) {
					for (const other of grid[j * cols + k]) {
						const dd = (s + other[2]) * 0.5
						if (Math.abs(other[0] - x) > dd || Math.abs(other[1] - y) > dd)
							continue
						if (Math.hypot(x - other[0], y - other[1]) < dd) {
							add = false
							break search
						}
					}
				}
			}
			if (add) {
				const point = [x, y, s]
				points.push(point)
				grid[gy * cols + gx].push(point)
				if (p.random(1) < 0.2) continue
				ctx.fillStyle = p.random(1) < 0.1 ? rcol() : "#000"
				ctx.beginPath()
				ctx.arc(x, y, 2, 0, Math.PI * 2)
				ctx.fill()
			}
		}

		// A round dot on every disc center
		for (const [x, y] of points) {
			if (p.random(1) < 0.1) continue
			ctx.fillStyle = p.random(1) < 0.1 ? rcol() : "#000"
			ctx.beginPath()
			ctx.arc(x, y, 1.5, 0, Math.PI * 2)
			ctx.fill()
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "disppp",
	})
}

new p5(sketch)
