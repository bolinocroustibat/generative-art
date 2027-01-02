import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of labial: the same subdivided rectangles with corner squares and triangles.
// The square at the centre of each rectangle turns a quarter turn per loop, and the dot on it
// circles around a loop that passes through the centre. At time 0 it is the still's picture; it
// loops.

type Rect = { x: number; y: number; w: number; h: number }

// A filled rectangle with its corner marks, centre square and dot
type Cell = {
	r: Rect
	ss: number
	fill: p5.Color
	corners: p5.Color
	squares: boolean[]
	triangles: p5.Color
	wedges: boolean[]
	square: p5.Color
	dot: p5.Color
	// Quarter turns per loop (±1) and the phase of the dot's circle
	dir: number
	offset: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let cells: Cell[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	// The still's random calls, in the same order; the cells are stored
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		cells = []

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		const sub = p.floor(p.random(30))
		for (let j = 0; j < sub; j++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			if (p.random(1) < 0.5) {
				const mw = r.w * p.random(0.4, 0.6)
				rects.push({ x: r.x, y: r.y, w: mw, h: r.h })
				rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: r.h })
			} else {
				const mh = r.h * p.random(0.4, 0.6)
				rects.push({ x: r.x, y: r.y, w: r.w, h: mh })
				rects.push({ x: r.x, y: r.y + mh, w: r.w, h: r.h - mh })
			}
			rects.splice(ind, 1)
		}

		for (const r of rects) {
			if (p.random(1) < 0.4) continue
			const fill = rcol()
			// A color that is overwritten before use, kept for the random sequence
			rcol()
			const ss = p.min(r.w, r.h) * 0.2
			const corners = rcol()
			const squares = [0, 1, 2, 3].map(() => p.random(1) < 0.5)
			const triangles = rcol()
			const wedges = [0, 1, 2, 3].map(() => p.random(1) < 0.5)
			const square = rcol()
			const dot = rcol()
			cells.push({
				r,
				ss,
				fill,
				corners,
				squares,
				triangles,
				wedges,
				square,
				dot,
				dir: 1,
				offset: 0,
			})
		}

		// Motion only, after all of the still's random calls
		for (const cell of cells) {
			cell.dir = p.random(1) < 0.5 ? -1 : 1
			cell.offset = p.random(p.TWO_PI)
		}
	}

	p.draw = (): void => {
		const phase = loopPhase(p)
		p.background(0)
		p.push()
		// Flat at z = 0 with a top-left origin
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()
		for (const c of cells) {
			const { r, ss } = c
			p.fill(c.fill)
			p.rect(r.x, r.y, r.w, r.h)

			p.fill(c.corners)
			if (c.squares[0]) p.rect(r.x, r.y, ss, ss)
			if (c.squares[1]) p.rect(r.x + r.w - ss, r.y, ss, ss)
			if (c.squares[2]) p.rect(r.x + r.w - ss, r.y + r.h - ss, ss, ss)
			if (c.squares[3]) p.rect(r.x, r.y + r.h - ss, ss, ss)

			p.fill(c.triangles)
			if (c.wedges[0]) p.triangle(r.x, r.y, r.x + ss, r.y, r.x, r.y + ss)
			if (c.wedges[1]) {
				p.triangle(r.x + r.w - ss, r.y, r.x + r.w, r.y + ss, r.x + r.w, r.y)
			}
			if (c.wedges[2]) {
				p.triangle(
					r.x + r.w - ss,
					r.y + r.h,
					r.x + r.w,
					r.y + r.h - ss,
					r.x + r.w,
					r.y + r.h,
				)
			}
			if (c.wedges[3]) {
				p.triangle(r.x + ss, r.y + r.h, r.x, r.y + r.h - ss, r.x, r.y + r.h)
			}

			const cx = r.x + r.w * 0.5
			const cy = r.y + r.h * 0.5
			p.push()
			p.translate(cx, cy)
			p.rotate(c.dir * phase * 0.25)
			p.fill(c.square)
			p.rect(-ss * 0.5, -ss * 0.5, ss, ss)
			p.pop()

			// The dot circles on a loop of radius ss / 5 through the centre
			const rr = ss * 0.2
			const a = c.dir * phase + c.offset
			p.fill(c.dot)
			p.ellipse(
				cx + rr * (Math.cos(a) - Math.cos(c.offset)),
				cy + rr * (Math.sin(a) - Math.sin(c.offset)),
				ss * 0.2,
				ss * 0.2,
			)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "labial_motion",
	})
}

new p5(sketch)
