import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of laditos: the same columns of slanted tiles. Each column of tiles slides up and
// down in a slow swing, neighbouring columns in opposite directions, and the slant of the tiles
// breathes a little. At time 0 it is the still's picture; it loops.

// Swing of a column, as a share of its width (with its phase offset it moves less than one tile,
// so no gap opens at the ends),
// and at most this many pixels of a 960 px high canvas
const SLIDE = 0.45
const MAX_SLIDE = 110
// Swing of the tiles' slant, as a share of it
const BREATHE = 0.4

type Rect = { x: number; y: number; w: number; h: number }

type Tile = { y1: number; y2: number; fill: string | CanvasGradient }

type Column = {
	x: number
	w: number
	dd: number
	dy: number
	slide: number
	offset: number
	tiles: Tile[]
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let columns: Column[] = []
	let background: HTMLCanvasElement
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		background = document.createElement("canvas")
		background.width = p.width
		background.height = p.height
		const bg = background.getContext("2d") as CanvasRenderingContext2D
		bg.fillStyle = "rgb(240, 240, 240)"
		bg.fillRect(0, 0, p.width, p.height)

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		const sub = p.floor(p.random(10, 30) * 0.8)
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			if (r.w < 4) continue
			const div = p.random(0.25, 0.75)
			const w1 = r.w * div
			const w2 = r.w * (1 - div)
			rects.push({ x: r.x, y: r.y, w: w1, h: r.h })
			rects.push({ x: r.x + w1, y: r.y, w: w2, h: r.h })
			rects.splice(ind, 1)
		}

		columns = []
		for (let i = 0; i < rects.length; i++) {
			const r = rects[i]
			bg.fillStyle = rcol()
			bg.fillRect(r.x, r.y, r.w, r.h)
			let alp1 = p.random(50)
			let alp2 = 0
			if (i % 2 === 0) {
				alp2 = alp1
				alp1 = 0
			}
			// Horizontal shade from the left edge to the right edge
			const gradient = bg.createLinearGradient(r.x, 0, r.x + r.w, 0)
			gradient.addColorStop(0, `rgba(0, 0, 0, ${alp1 / 255})`)
			gradient.addColorStop(1, `rgba(0, 0, 0, ${alp2 / 255})`)
			bg.fillStyle = gradient
			bg.fillRect(r.x, r.y, r.w, r.h)

			p.random(5, 20)
			const dd = r.w * p.random(0.2, 0.3)
			const cc = p.height / r.w + 2
			let dy = dd * p.random(0.2) * 3 * p.random(0.6, 1)
			if (i % 2 === 0) dy *= -1
			const tiles: Tile[] = []
			for (let j = p.random(-2, -1); j < cc; j++) {
				if (p.random(1) < 0.2) continue
				const top = rcol()
				const bottom = p.random(1) < 0.2 ? rcol() : top
				const y1 = r.y + r.w * j + dd * 0.5
				const y2 = r.y + r.w * (j + 1) - dd * 0.5
				let fill: string | CanvasGradient = top
				if (bottom !== top) {
					fill = ctx.createLinearGradient(0, y1, 0, y2)
					fill.addColorStop(0, top)
					fill.addColorStop(1, bottom)
				}
				tiles.push({ y1, y2, fill })
			}
			columns.push({ x: r.x, w: r.w, dd, dy, slide: 0, offset: 0, tiles })
		}

		// Motion only, after all of the still's random calls
		const u = p.height / 960
		for (let i = 0; i < columns.length; i++) {
			const c = columns[i]
			const amp = Math.min(c.w * SLIDE, MAX_SLIDE * u) * p.random(0.6, 1)
			c.slide = i % 2 === 0 ? amp : -amp
			c.offset = p.random(-0.8, 0.8)
		}
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		ctx.drawImage(background, 0, 0)
		for (const c of columns) {
			const shift = c.slide * (Math.sin(phase + c.offset) - Math.sin(c.offset))
			const dy =
				c.dy * (1 + BREATHE * (Math.cos(phase + c.offset) - Math.cos(c.offset)))
			const left = c.x + c.dd
			const right = c.x + c.w - c.dd
			ctx.save()
			ctx.translate(0, shift)
			for (const t of c.tiles) {
				ctx.fillStyle = t.fill
				ctx.beginPath()
				ctx.moveTo(left, t.y1 + dy)
				ctx.lineTo(right, t.y1 - dy)
				ctx.lineTo(right, t.y2 - dy)
				ctx.lineTo(left, t.y2 + dy)
				ctx.closePath()
				ctx.fill()
			}
			ctx.restore()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "laditos/laditos_motion",
	})
}

new p5(sketch)
