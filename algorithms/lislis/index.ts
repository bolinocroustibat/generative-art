import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960
const ROWS = 8000
// Rows drawn per frame
const ROWS_PER_FRAME = 250

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let row = 0
	let columns = 1
	let det = 0
	let ic = 0
	let dc = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// Palette position to color, held on the first color and snapping to the next
	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, (v % 1) ** 10.8)
	}

	const setDone = (value: string): void => {
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.canvas.dataset.done = value
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.blendMode(p.BLEND)
		p.background(0, 2, 4)
		columns = p.floor(p.random(2, 12))
		det = p.random(0.08, 0.1) * 0.012
		ic = p.random(100)
		dc = p.random(0.01)
		row = 0
		setDone("false")
		p.loop()
	}

	p.draw = (): void => {
		if (colors.length === 0 || row >= ROWS) return
		const scale = p.min(p.width, p.height) / SPACE
		const dd = 20
		const ww = (SPACE - dd * 2) / columns
		const hh = (SPACE - dd * 2) / ROWS

		p.push()
		p.translate((p.width - SPACE * scale) / 2, (p.height - SPACE * scale) / 2)
		p.scale(scale)
		p.blendMode(p.ADD)
		p.noFill()
		p.strokeWeight(1)
		const end = Math.min(ROWS, row + ROWS_PER_FRAME)
		for (; row < end; row++) {
			const yy = dd + hh * row
			const c = getColor(p.noise(ic + dc * row) * colors.length * 2)
			c.setAlpha(28)
			p.stroke(c)
			for (let i = 0; i < columns; i++) {
				noiseLine(dd + ww * i, yy, dd + ww * (i + 1), yy)
			}
		}
		p.pop()

		if (row >= ROWS) {
			setDone("true")
			p.noLoop()
		}
	}

	// A noise-driven wander from (x1, y1), rotated and stretched to end at (x2, y2)
	const noiseLine = (x1: number, y1: number, x2: number, y2: number): void => {
		const lar = p.floor(p.dist(x1, y1, x2, y2))
		const desAng = Math.atan2(y2 - y1, x2 - x1)
		const xs: number[] = [0]
		const ys: number[] = [0]
		let ix = 0
		let iy = 0
		const dx = x1 * 0.001
		const dy = y1 * 0.001
		for (let k = 0; k < lar * 0.4; k++) {
			const ang =
				(simplexNoise(dx + seed * 0.02 + ix * det, dy + iy * det) * 2 - 1) *
					Math.PI *
					30 +
				desAng
			ix += Math.cos(ang) * 2
			iy += Math.sin(ang) * 2
			xs.push(ix)
			ys.push(iy)
		}
		const last = xs.length - 1
		const ang = Math.atan2(ys[last], xs[last])
		const dis = Math.hypot(xs[last], ys[last])
		const rot = -ang + desAng
		const cos = Math.cos(rot)
		const sin = Math.sin(rot)
		const m = dis > 0 ? lar / dis : 1

		p.beginShape()
		for (let k = 0; k < xs.length; k++) {
			p.vertex(
				x1 + (xs[k] * cos - ys[k] * sin) * m,
				y1 + (xs[k] * sin + ys[k] * cos) * m,
			)
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "lislis",
	})
}

new p5(sketch)
