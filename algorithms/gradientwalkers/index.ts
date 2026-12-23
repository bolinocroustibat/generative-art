import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Steps for the four walker directions: right, down, left, up
const DX = [1, 0, -1, 0]
const DY = [0, 1, 0, -1]

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		generate()
	}

	// Quad filled with a linear gradient from (gx1, gy1) in color c1 to (gx2, gy2) in color c2,
	// like Processing's per-vertex fill on an axis-aligned quad
	const gradRect = (
		x: number,
		y: number,
		w: number,
		h: number,
		gx1: number,
		gy1: number,
		gx2: number,
		gy2: number,
		c1: string,
		c2: string,
	): void => {
		const gradient = ctx.createLinearGradient(gx1, gy1, gx2, gy2)
		gradient.addColorStop(0, c1)
		gradient.addColorStop(1, c2)
		ctx.fillStyle = gradient
		ctx.fillRect(x, y, w, h)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)

		const cc = p.floor(p.random(8, p.random(20, 40)))
		// Square cells sized from the short side; the grid covers the whole canvas
		const ss = p.min(p.width, p.height) / cc
		const cols = p.ceil(p.width / ss - 0.001)
		const rows = p.ceil(p.height / ss - 0.001)

		const values: number[][] = []
		p.stroke(0, 10)
		p.noFill()
		for (let i = 0; i < cols; i++) {
			values.push(new Array<number>(rows).fill(-1))
		}
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				p.rect(i * ss, j * ss, ss, ss)
			}
		}

		for (let i = 0; i < 100; i++) {
			let xx = p.floor(p.random(cols))
			let yy = p.floor(p.random(rows))
			let dir = p.floor(p.random(4))
			for (let j = 0; j < 200; j++) {
				xx += DX[dir]
				yy += DY[dir]
				if (p.random(1) < 0.25) {
					dir += Math.trunc(p.random(-2, 2))
					if (dir < 0) dir = 3
					if (dir > 3) dir = 0
				}
				const ndir = dir * 2
				if (xx >= 0 && xx < cols && yy >= 0 && yy < rows) {
					values[xx][yy] = ndir
				}
			}
		}

		p.noStroke()
		const clear = "rgba(0,0,0,0)"
		const shadow = `rgba(0,0,0,${240 / 255})`
		const white = "#FFFFFF"
		const black = "#000000"
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const x = i * ss
				const y = j * ss
				const val = values[i][j]

				if (val === 0 || val === 4) {
					gradRect(x, y - ss, ss, ss, 0, y - ss, 0, y, clear, shadow)
					gradRect(x, y + ss, ss, ss, 0, y + ss * 2, 0, y + ss, clear, shadow)
				}

				if (val === 2 || val === 6) {
					gradRect(x - ss, y, ss, ss, x - ss, 0, x, 0, clear, shadow)
					gradRect(x + ss, y, ss, ss, x + ss * 2, 0, x + ss, 0, clear, shadow)
				}

				if (val === 0) gradRect(x, y, ss, ss, x, 0, x + ss, 0, white, black)
				if (val === 2) gradRect(x, y, ss, ss, 0, y, 0, y + ss, white, black)
				if (val === 4) gradRect(x, y, ss, ss, x, 0, x + ss, 0, black, white)
				if (val === 6) gradRect(x, y, ss, ss, 0, y, 0, y + ss, black, white)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gradientwalkers",
	})
}

new p5(sketch)
