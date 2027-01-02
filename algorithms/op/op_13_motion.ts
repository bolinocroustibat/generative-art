import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of op/op_13: the same grid of black and white discs with rings over a
// checkerboard. The grid slides diagonally by one cell per loop over the still checkerboard (one
// cell along, its colours are back in place), and the rings swell and shrink a little, in a wave
// that runs across the grid. At time 0 it is the still's picture; it loops.

// How much the rings swell, as a share of their size
const PULSE = 0.15

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	// The checkerboard, which stays put
	let board: HTMLCanvasElement
	let cw = 0
	let ch = 0
	let amp = 0
	let sc = 0
	let front: string[] = []
	let ring = ""
	let dirX = 1
	let dirY = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const css = (c: p5.Color): string =>
		`rgb(${p.red(c)},${p.green(c)},${p.blue(c)})`

	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)

		cw = p.floor(p.random(8, p.random(20, 30)))
		p.random(8, p.random(20, 30)) // a row count, drawn and then replaced by square cells
		// Square cells
		const ww = p.width / cw
		const hh = ww
		ch = p.ceil(p.height / hh)

		p.noStroke()

		const c1 = p.lerpColor(getColor(), p.color(0), p.random(0.6, 1))
		const c2 = p.lerpColor(getColor(), p.color(255), p.random(0.6, 1))
		const c3 = getColor()
		const c4 = getColor()
		const c5 = getColor()
		getColor() // three unused colours, kept for the random sequence
		getColor()
		getColor()
		p.strokeCap(p.SQUARE)

		const rnd = p.floor(p.random(3))
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				if (rnd === 0) p.fill(i % 2 === 0 ? c1 : c2)
				if (rnd === 1) p.fill(j % 2 === 0 ? c1 : c2)
				if (rnd === 2) p.fill((i + j) % 2 === 0 ? c1 : c2)
				if (p.random(1) < 0.1) {
					p.fill(p.random(1) < 0.5 ? c1 : c2)
				}
				p.rect(i * ww, j * hh, ww, hh)
			}
		}
		board = document.createElement("canvas")
		board.width = p.width
		board.height = p.height
		board.getContext("2d")?.drawImage(p.drawingContext.canvas, 0, 0)

		amp = p.random(0.1, 0.4)
		p.random(10000) // unused values, kept for the random sequence
		p.random(0.05)
		sc = p.random(0.3, 0.8)
		for (let j = -1; j < ch; j++) {
			for (let i = -1; i < cw; i++) {
				// Two unused angles per cell, kept for the random sequence
				p.random(p.TWO_PI)
				p.random(p.TWO_PI)
			}
		}
		front = [css(c3), css(c4)]
		ring = css(c5)

		// Motion only, after all of the still's random calls: which way the grid slides
		dirX = p.random(1) < 0.5 ? -1 : 1
		dirY = p.random(1) < 0.5 ? -1 : 1
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		const ww = p.width / cw
		const slide = phase / p.TWO_PI
		const ox = slide * dirX * ww
		const oy = slide * dirY * ww
		ctx.drawImage(board, 0, 0, p.width, p.height)

		// The shapes of a cell never overlap those of another, so each kind is drawn for all
		// cells at once, one path per colour; one extra row and column on each side come in as
		// the grid slides
		const dots = [new Path2D(), new Path2D()]
		const discs = [new Path2D(), new Path2D()]
		const inner = [new Path2D(), new Path2D()]
		const rings = new Path2D()
		const circle = (path: Path2D, x: number, y: number, r: number): void => {
			path.moveTo(x + r, y)
			path.arc(x, y, r, 0, p.TWO_PI)
		}
		for (let j = -2; j <= ch; j++) {
			for (let i = -2; i <= cw; i++) {
				const k = Math.abs((i + j) % 2)
				const xx = (i + 0.5) * ww + ox
				const yy = (j + 0.5) * ww + oy
				circle(dots[k], xx, yy, (ww * amp) / 2)
				circle(discs[k], xx + ww * 0.5, yy + ww * 0.5, ww / 2)
				circle(inner[k], xx + ww * 0.5, yy + ww * 0.5, ww / 4)
				const wave = (i - j) * 0.6
				const pulse = 1 + PULSE * (Math.sin(phase + wave) - Math.sin(wave))
				circle(rings, xx + ww * 0.5, yy + ww * 0.5, (ww * sc * pulse) / 2)
			}
		}
		for (let k = 0; k < 2; k++) {
			ctx.fillStyle = front[k]
			ctx.fill(dots[k])
		}
		ctx.fillStyle = "#000"
		ctx.fill(discs[0])
		ctx.fillStyle = "#fff"
		ctx.fill(discs[1])
		for (let k = 0; k < 2; k++) {
			ctx.fillStyle = front[k]
			ctx.fill(inner[k])
		}
		ctx.strokeStyle = ring
		ctx.lineWidth = ww * 0.1
		ctx.stroke(rings)
	}

	const getColor = (): p5.Color => {
		const v = p.random(colors.length) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, v % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "op/op_13_motion",
	})
}

new p5(sketch)
