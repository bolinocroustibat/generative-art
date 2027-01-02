import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopFlip,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of esquinas: the same quadtree of bevelled corner tiles. One after another, in a
// wave that spreads from the middle, each tile's small square and bevels flip like a card, across
// the tile's middle, so the raised corner moves to the neighbouring corner with its light still
// from the same side; half a loop later they flip back. At time 0 it is the still's picture; it
// loops.

// Share of the loop a flip takes
const FLIP_LENGTH = 0.16

type Quad = { x: number; y: number; z: number }

type Tile = Quad & {
	fill: p5.Color
	dx: number
	dy: number
	horizontal: boolean
	start: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let ready = false
	let tiles: Tile[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const getColor = (value: number): p5.Color => {
		const v = value % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, v % 1)
	}

	// Fills a polygon with a linear gradient between two points
	const gradientShape = (
		points: [number, number][],
		from: [number, number],
		to: [number, number],
		rgb: number,
		alpha: number,
	): void => {
		const gradient = ctx.createLinearGradient(from[0], from[1], to[0], to[1])
		gradient.addColorStop(0, `rgba(${rgb}, ${rgb}, ${rgb}, ${alpha / 255})`)
		gradient.addColorStop(1, `rgba(${rgb}, ${rgb}, ${rgb}, 0)`)
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.moveTo(points[0][0], points[0][1])
		for (const point of points.slice(1)) ctx.lineTo(point[0], point[1])
		ctx.closePath()
		ctx.fill()
	}

	// Spends the still's random calls in its order and stores the tiles
	const build = (): void => {
		p.randomSeed(seed)

		// The original square fills its 960 x 960 canvas: here it covers the long side
		const quads: Quad[] = [{ x: 0, y: 0, z: p.max(p.width, p.height) }]
		const sub = p.floor(p.pow(10, p.random(1, p.random(1, 2))))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(quads.length))
			const q = quads[ind]
			const ms = q.z * 0.5
			quads.push({ x: q.x - ms * 0.5, y: q.y - ms * 0.5, z: ms })
			quads.push({ x: q.x + ms * 0.5, y: q.y - ms * 0.5, z: ms })
			quads.push({ x: q.x + ms * 0.5, y: q.y + ms * 0.5, z: ms })
			quads.push({ x: q.x - ms * 0.5, y: q.y + ms * 0.5, z: ms })
			quads.splice(ind, 1)
		}

		tiles = []
		for (const q of quads) {
			getColor(colors.length * p.random(2))
			const fill = getColor(colors.length * p.random(2))
			p.random(0.2, 1)
			const dir = p.floor(p.random(4))
			const dx = (p.floor(dir / 2) % 2) * 2 - 1
			const dy = (dir % 2) * 2 - 1
			tiles.push({ ...q, fill, dx, dy, horizontal: true, start: 0 })
		}

		// Motion only, after all of the still's random calls: a wave from the middle, with a little
		// spread so neighbours do not flip together
		const far = p.max(p.width, p.height) * 0.75
		for (const t of tiles) {
			t.horizontal = p.random(1) < 0.5
			const wave = p.mag(t.x, t.y) / far + p.random(-0.12, 0.12)
			t.start = (0.5 - FLIP_LENGTH) * p.constrain(wave, 0, 1)
		}
		ready = true
	}

	// The small square and the two bevels of a tile, drawn around its centre
	const drawCorner = (t: Tile): void => {
		const { x, y, z, dx, dy } = t
		const ms = 0.25
		const dd = (z - z * ms) * 0.5
		const h = z * 0.5
		p.rect(x + dd * dx, y + dd * dy, z * ms, z * ms)
		const d2 = h - dd * 2

		// Dark bevel: alpha 80 on the inner edge, fading to the outer edge
		gradientShape(
			[
				[x - dx * d2, y + dy * h],
				[x - dx * d2, y - dy * d2],
				[x - dx * h, y - dy * h],
				[x - dx * h, y + dy * h],
			],
			[x - dx * d2, 0],
			[x - dx * h, 0],
			0,
			80,
		)

		// Light bevel
		gradientShape(
			[
				[x - dx * d2, y - dy * d2],
				[x + dx * h, y - dy * d2],
				[x + dx * h, y - dy * h],
				[x - dx * h, y - dy * h],
			],
			[0, y - dy * d2],
			[0, y - dy * h],
			255,
			80,
		)
	}

	p.draw = (): void => {
		if (!ready) return
		const time = loopPhase(p) / (Math.PI * 2)
		p.background(0)
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.rectMode(p.CENTER)
		p.noStroke()
		for (const t of tiles) {
			p.fill(t.fill)
			p.rect(t.x, t.y, t.z, t.z)
			const flip = loopFlip(time, t.start, FLIP_LENGTH)
			if (flip === 1) {
				drawCorner(t)
				continue
			}
			// Only the transform changes, so the fill state that p5 caches stays in step
			const matrix = ctx.getTransform()
			ctx.translate(t.x, t.y)
			if (t.horizontal) ctx.scale(flip, 1)
			else ctx.scale(1, flip)
			ctx.translate(-t.x, -t.y)
			drawCorner(t)
			ctx.setTransform(matrix)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "esquinas_motion",
	})
}

new p5(sketch)
