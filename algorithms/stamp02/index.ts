import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import { fillPath, fit960, noiseLine } from "../../helpers/stamp.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const sketch = (p: p5) => {
	let seed: number
	let palette: string[] = []
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		palette = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// 30 to 50 colors drawn from the active palette, so their weights vary
		colors = palette
		const count = p.floor(p.random(3, 6) * 10)
		const picked: string[] = []
		for (let i = 0; i < count; i++) picked.push(rcol())
		colors = picked

		p.push()
		p.background(rcol())
		fit960(p)

		const grid = 40
		const cc = p.floor(100 * p.random(0.8, 1) * 0.9)
		const amp = p.random(8, 10) * 0.4
		forms(p.floor(cc / 4), grid, amp * 5, 4)

		const det = p.random(0.004)
		const points: { x: number; y: number; z: number }[] = []
		p.noStroke()
		for (let i = 0; i < 1500; i++) {
			const x = p.random(960)
			const y = p.random(960)
			let n = simplexNoise(x * det, y * det, seed)
			n = p.constrain(n * 3.5 - 1.5, 0, 1)
			const z = n ** 1.2 * 60

			let add = true
			for (const o of points) {
				if (p.dist(x, y, o.x, o.y) < (z + o.z) * 1.1) {
					add = false
					break
				}
			}
			if (add) points.push({ x, y, z })

			p.fill(rcol())
			p.ellipse(x, y, z, z)
			p.fill(255, 40)
			p.ellipse(x + z * 0.2, y - z * 0.2, z * 0.2, z * 0.2)
		}

		forms(cc * 3, grid / 2, amp * 0.04, 4)
		forms(p.floor(cc / 1.8), grid / 4, amp * 1.4, 10)
		p.pop()
	}

	const forms = (cc: number, grid: number, amp: number, dd: number): void => {
		for (let i = 0; i < cc; i++) {
			let x1 = p.random(960 + grid)
			let y1 = p.random(960 + grid)
			let x2 =
				x1 + p.random(-450, 450) * p.random(0.5) * p.random(1) * p.random(amp)
			let y2 = y1 + p.random(-450, 450) * p.random(0.5) * p.random(amp)

			x1 -= x1 % grid
			y1 -= y1 % grid
			x2 -= x2 % grid
			y2 -= y2 % grid

			if (p.random(1) < 0.5) {
				x1 -= x1 % (grid * 2)
				y1 -= y1 % (grid * 2)
				x2 -= x2 % (grid * 2)
				y2 -= y2 % (grid * 2)
			}

			const det = 0.001 * p.random(p.random(10)) * dd

			const cx = (x1 + x2) * 0.5
			const cy = (y1 + y2) * 0.5
			const div = p.random(1) < 0.1 ? 50 : 5
			for (let k = 0; k < div; k++) {
				const mul = p.map(k, 0, div, 1, 0)
				rcol()
				const pts = noiseLine(
					p,
					p.lerp(x1, cx, mul),
					p.lerp(y1, cy, mul),
					p.lerp(x2, cx, mul),
					p.lerp(y2, cy, mul),
					det,
				)
				fillPath(ctx, pts, rcol())
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "stamp02",
	})
}

new p5(sketch)
