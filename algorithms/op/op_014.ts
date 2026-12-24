import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const SHADOW = 240

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)

		const cc = p.floor(p.random(8, p.random(20, 40)))
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)

		const values: number[][] = []
		p.stroke(0, 10)
		p.noFill()
		for (let i = 0; i < cc; i++) {
			values.push(new Array<number>(rows).fill(-1))
		}
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cc; i++) {
				p.rect(i * ss, j * ss, ss, ss)
			}
		}

		// Random walkers on the grid, scaled from 100 walkers on a square grid
		const walkers = p.round((100 * rows) / cc)
		for (let i = 0; i < walkers; i++) {
			let xx = p.floor(p.random(cc))
			let yy = p.floor(p.random(rows))
			let dir = p.floor(p.random(4))
			for (let j = 0; j < 200; j++) {
				xx += Math.trunc(Math.cos(dir * p.HALF_PI))
				yy += Math.trunc(Math.sin(dir * p.HALF_PI))
				if (p.random(1) < 0.25) {
					dir += Math.trunc(p.random(-2, 2))
					if (dir < 0) dir = 3
					if (dir > 3) dir = 0
				}
				const ndir = dir * 2
				if (xx >= 0 && xx < cc && yy >= 0 && yy < rows) {
					values[xx][yy] = ndir
				}
			}
		}

		p.noStroke()
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cc; i++) {
				const x = i * ss
				const y = j * ss
				const val = values[i][j]

				// Black shadows on the neighbors across the stripe, opaque at the cell edge
				if (val === 0 || val === 4) {
					gradientRect(x, y - ss, ss, ss, "y", [0, 0], [0, SHADOW])
					gradientRect(x, y + ss, ss, ss, "y", [0, SHADOW], [0, 0])
				}
				if (val === 2 || val === 6) {
					gradientRect(x - ss, y, ss, ss, "x", [0, 0], [0, SHADOW])
					gradientRect(x + ss, y, ss, ss, "x", [0, SHADOW], [0, 0])
				}

				if (val === 0) gradientRect(x, y, ss, ss, "x", [255, 255], [0, 255])
				if (val === 2) gradientRect(x, y, ss, ss, "y", [255, 255], [0, 255])
				if (val === 4) gradientRect(x, y, ss, ss, "x", [0, 255], [255, 255])
				if (val === 6) gradientRect(x, y, ss, ss, "y", [0, 255], [255, 255])
			}
		}
	}

	// Axis-aligned rect with a linear gray gradient from its left (or top) edge to the opposite one.
	const gradientRect = (
		x: number,
		y: number,
		w: number,
		h: number,
		axis: "x" | "y",
		from: [number, number],
		to: [number, number],
	): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const gradient =
			axis === "x"
				? ctx.createLinearGradient(x, 0, x + w, 0)
				: ctx.createLinearGradient(0, y, 0, y + h)
		gradient.addColorStop(0, rgba(from))
		gradient.addColorStop(1, rgba(to))
		ctx.fillStyle = gradient
		ctx.fillRect(x, y, w, h)
	}

	const rgba = ([gray, alpha]: [number, number]): string =>
		`rgba(${gray},${gray},${gray},${alpha / 255})`

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "op/op_014",
	})
}

new p5(sketch)
