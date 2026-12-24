import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Cell = { x: number; y: number }

const sketch = (p: p5) => {
	let seed: number

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(0)

		// Drawn in a space where the short side of the canvas is 960 units
		const unit = p.min(p.width, p.height) / 960
		p.scale(unit)
		const cc = p.floor(p.random(18, 26))
		const ss = 960 / cc
		const cols = p.ceil(p.width / unit / ss)
		const rows = p.ceil(p.height / unit / ss)
		// Center the grid on the canvas
		p.translate(
			(p.width / unit - cols * ss) / 2,
			(p.height / unit - rows * ss) / 2,
		)

		p.noStroke()
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				p.fill(255)
				p.rect(i * ss + 1, j * ss, ss - 2, ss - 2, 2)
				if (p.random(1) < 0.1) {
					p.fill(0)
					p.circle((i + 0.5) * ss, (j + 0.5) * ss - 1, ss * 0.25)
				}
			}
		}

		const used: boolean[][] = Array.from({ length: cols }, () =>
			new Array<boolean>(rows).fill(false),
		)
		const walks = p.floor((90 * cols * rows) / (cc * cc))
		const cx = (c: Cell): number => (c.x + 0.5) * ss
		const cy = (c: Cell): number => (c.y + 0.5) * ss - 1

		const path = (cells: Cell[], dx: number, dy: number): void => {
			p.beginShape()
			for (const c of cells) p.vertex(cx(c) + dx, cy(c) + dy)
			p.endShape()
		}

		for (let j = 0; j < walks; j++) {
			const cells: Cell[] = []
			let x = p.floor(p.random(cols))
			let y = p.floor(p.random(rows))
			const lar = p.floor(p.random(60) * p.random(1))
			for (let i = 0; i < lar; i++) {
				for (let k = 0; k < 4; k++) {
					let nx = x
					let ny = y
					const horizontal = p.random(1) < 0.5
					const step = p.random(1) < 0.5 ? -1 : 1
					if (horizontal) nx += step
					else ny += step
					if (nx >= 0 && nx < cols && ny >= 0 && ny < rows && !used[nx][ny]) {
						used[nx][ny] = true
						x = nx
						y = ny
						cells.push({ x, y })
						break
					}
				}
			}

			const ns = ss * p.random(p.random(p.random(0.2, 0.5), 0.9), 0.9)

			p.noFill()
			p.strokeCap(p.SQUARE)
			p.strokeJoin(p.MITER)
			p.strokeWeight(ns)
			p.stroke(0, 20)
			path(cells, 4, 4)
			p.stroke(0)
			path(cells, 0, 0)
			p.stroke(255)
			p.strokeWeight(ns * 0.05)
			path(cells, 0, 0)

			if (cells.length < 2) continue

			for (const c of [cells[0], cells[cells.length - 1]]) {
				p.noStroke()
				p.fill(255, 0, 0)
				p.circle(cx(c), cy(c), ns * 0.5)
				p.noFill()
				p.stroke(255, 0, 0)
				p.strokeWeight(ns * 0.05)
				if (p.random(1) < 0.1) p.circle(cx(c), cy(c), ss * 2)
			}
		}

		p.noStroke()
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				p.fill(255 * p.floor(p.random(2)))
				p.circle((i + 0.5) * ss, (j + 0.5) * ss - 1, ss * 0.08)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tata",
	})
}

new p5(sketch)
