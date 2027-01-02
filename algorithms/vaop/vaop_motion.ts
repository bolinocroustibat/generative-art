import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of vaop: the same checkerboard of nested squares under four-petal stars. The
// nested squares flow in and out of their cells: the sizes of all the squares of a cell slide by
// a share of one ring, with a quarter-loop lag between the two colors of the checkerboard, so
// rings grow out of the centers and sink back. The stars stay still on top. At time 0 it is the
// still's picture; it loops.

// Rings of a cell, from the outer (the cell's own square) to the center, with spare ones
// on both sides for the slide
const FIRST_RING = -3
const LAST_RING = 11
// Slide of the rings, in rings
const SLIDE = 0.5

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let pair1: [string, string] = ["", ""]
	let ss = 1
	let ci = 0
	let cj = 0
	let stars: HTMLCanvasElement | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// Two different palette colors (the same one if the palette has only one)
	const pair = (): [string, string] => {
		const a = rcol()
		let b = rcol()
		if (new Set(colors).size > 1) while (a === b) b = rcol()
		return [a, b]
	}

	// The random calls of the picture, then the stars drawn once on a transparent layer.
	// Negative remainders keep the previous fill, like the remainder of a negative index.
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		rcol()
		const cc = Math.trunc(p.random(2, 6)) * 2
		ss = p.min(p.width, p.height) / cc
		ci = Math.ceil(p.width / ss)
		cj = Math.ceil(p.height / ss)
		const [col1, col2] = pair()
		const [col3, col4] = pair()
		pair1 = [col1, col2]
		p.random(1)

		const layer = document.createElement("canvas")
		layer.width = p.width
		layer.height = p.height
		const g = layer.getContext("2d") as CanvasRenderingContext2D
		const pick = (v: number, even: string, odd: string): void => {
			if (v % 2 === 0) g.fillStyle = even
			if (v % 2 === 1) g.fillStyle = odd
		}
		const disc = (x: number, y: number, d: number): void => {
			g.beginPath()
			g.arc(x, y, d * 0.5, 0, Math.PI * 2)
			g.fill()
		}
		const quad = (pts: number[]): void => {
			g.beginPath()
			g.moveTo(pts[0], pts[1])
			for (let k = 2; k < pts.length; k += 2) g.lineTo(pts[k], pts[k + 1])
			g.closePath()
			g.fill()
		}
		const a1 = ss * 0.3
		const a2 = ss * 0.3
		for (let j = -1; j <= cj; j++) {
			for (let i = -1; i <= ci; i++) {
				const xx = i * ss
				const yy = j * ss
				const val = i + j
				pick(val, col2, col1)
				disc(xx + ss * 0.5, yy + ss * 0.5, ss * 0.05)
				pick(val + 2, col4, col3)
				quad([xx + a1, yy + a1, xx, yy + a2, xx - a1, yy + a1, xx, yy])
				quad([xx, yy, xx + a1, yy - a1, xx, yy - a2, xx - a1, yy - a1])
				pick(val + 1, col4, col3)
				quad([xx, yy, xx + a1, yy + a1, xx + a2, yy, xx + a1, yy - a1])
				quad([xx, yy, xx - a1, yy + a1, xx - a2, yy, xx - a1, yy - a1])
				pick(val + 1, col2, col1)
				disc(xx, yy, ss * 0.25)
				pick(val, col2, col1)
				disc(xx, yy, ss * 0.125)
			}
		}
		stars = layer
	}

	// The nested squares of every visible cell, ring by ring, one path per color; cells with an
	// even and an odd i + j slide a quarter of a loop apart
	p.draw = (): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		const slides = [0, Math.PI / 2].map(
			(offset) => SLIDE * (Math.sin(phase + offset) - Math.sin(offset)),
		)
		for (let k = FIRST_RING; k <= LAST_RING; k++) {
			const paths = [new Path2D(), new Path2D()]
			let used = false
			for (let j = 0; j < cj; j++) {
				for (let i = 0; i < ci; i++) {
					const val = i + j
					const amp = Math.min(1, (9 - k - slides[val % 2]) * 0.1)
					if (amp <= 0) continue
					const side = ss * amp
					const cx = i * ss + ss * 0.5
					const cy = j * ss + ss * 0.5
					paths[(val + k + 2 * LAST_RING) % 2].rect(
						cx - side * 0.5,
						cy - side * 0.5,
						side,
						side,
					)
					used = true
				}
			}
			if (!used) continue
			ctx.fillStyle = pair1[0]
			ctx.fill(paths[0])
			ctx.fillStyle = pair1[1]
			ctx.fill(paths[1])
		}
		if (stars) ctx.drawImage(stars, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "vaop_motion",
	})
}

new p5(sketch)
