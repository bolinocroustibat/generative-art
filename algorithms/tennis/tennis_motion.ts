import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Radius of the circle the angle noise travels in one loop
const ANGLE_DRIFT = 0.12
// Radius of the circle the size noise travels in one loop
const SIZE_DRIFT = 0.25

type Cell = { x: number; y: number }

// Moving version of tennis: wind blows over the same grid of rectangles. The noise fields that
// turn and size them are sampled along circles that start at the still's samples, so at time 0
// it is the still's picture; the rectangles sway, grow and shrink, and the loop is seamless.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let c1: p5.Color
	let c2: p5.Color
	let c3: p5.Color
	let size = 0
	let des = 0
	let ia = 0
	let da = 0
	let is = 0
	let ds = 0
	let cells: Cell[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		// Colors and the grid are picked before seeding, so every render differs
		c1 = rcol()
		c2 = differentColor([c1])
		c3 = differentColor([c1, c2])

		size = p.max(p.width, p.height)
		const cc = p.floor(p.random(5, 20))
		des = size / cc
		ia = p.random(10000)
		da = (p.random(0.001) * p.random(0.2, 1) * 960) / size
		is = p.random(10000)
		ds = (p.random(0.01) * p.random(0.2, 1) * 960) / size
		const id = p.random(des)
		const md = p.random(0.3)

		// The jitter comes from the seed: the shadow and the rectangles share it
		p.randomSeed(seed)
		cells = []
		for (let j = -1; j <= cc + 1; j++) {
			for (let i = -1; i <= cc + 1; i++) {
				cells.push({
					x: id + (i + p.random(-md, md)) * des,
					y: id + (j + p.random(-md, md)) * des,
				})
			}
		}
	}

	const drawGrid = (shadow: boolean, loop: number): void => {
		const sa = Math.sin(loop) * ANGLE_DRIFT
		const ca = (Math.cos(loop) - 1) * ANGLE_DRIFT
		const sz = Math.sin(loop) * SIZE_DRIFT
		const cz = (Math.cos(loop) - 1) * SIZE_DRIFT
		for (const { x, y } of cells) {
			const dis = p.noise(is + x * ds + sz, is + y * ds, cz) * des
			const ang = p.noise(ia + x * da + sa, ia + y * da, ca) * p.TWO_PI * 2
			p.push()
			p.translate(x, y)
			p.rotate(ang)
			if (!shadow) p.strokeWeight(dis * 0.03)
			p.rect(0, 0, dis, dis * 0.14)
			p.pop()
		}
	}

	p.draw = (): void => {
		if (cells.length === 0) return
		const loop = loopPhase(p)

		p.background(c1)
		p.rectMode(p.CENTER)
		p.noStroke()
		p.fill(0, 20)
		const offset = (5 * size) / 960
		p.push()
		p.translate(-offset, -offset)
		drawGrid(true, loop)
		p.pop()

		p.stroke(c2)
		p.fill(c3)
		drawGrid(false, loop)
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	// Pick a color unlike the others; gives up after a while on small palettes
	const differentColor = (others: p5.Color[]): p5.Color => {
		let col = rcol()
		let tries = 0
		while (
			others.some((other) => other.toString() === col.toString()) &&
			tries < 100
		) {
			col = rcol()
			tries++
		}
		return col
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "tennis/tennis_motion",
	})
}

new p5(sketch)
