import p5 from "p5"
import {
	getCanvasDimensions,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of fabri: the same black rectangles, each filled with a white cosine wave drawn
// one row at a time. The phase of every wave swings slowly back and forth, each rectangle with its
// own reach and timing, so the moiré of the rows drifts up and down and the white shapes lean
// and ease back. At time 0 it is the still's picture; it loops.

// Reach of a wave's phase swing, in radians
const SWING_MIN = 0.6
const SWING_MAX = 1.3

type Rect = { x: number; y: number; w: number; h: number }
type Wave = Rect & {
	freq: number
	steps: number
	swing: number
	offset: number
}

const sketch = (p: p5) => {
	let seed: number
	let ready = false
	let unit = 1
	let waves: Wave[] = []
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		// Density 2 like the still: its lines are finer than a pixel
		p.pixelDensity(2)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in a 2048 x 2048 space with a 128 px grid
		unit = p.min(p.width, p.height) / 2048
		const sep = 128 * unit

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		const sub = p.floor(p.random(20))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const nw = p.floor(p.random(1, r.w / sep)) * sep
			const nh = p.floor(p.random(1, r.h / sep)) * sep
			rects.push({ x: r.x, y: r.y, w: nw, h: nh })
			rects.push({ x: r.x + nw, y: r.y, w: r.w - nw, h: nh })
			rects.push({ x: r.x + nw, y: r.y + nh, w: r.w - nw, h: r.h - nh })
			rects.push({ x: r.x, y: r.y + nh, w: nw, h: r.h - nh })
			rects.splice(ind, 1)
		}

		waves = rects.map((r) => {
			// Frequency in radians per pixel of the 2048 px space
			const freq = p.random(p.random(0.5), 10)
			return { ...r, freq, steps: r.h / unit, swing: 0, offset: 0 }
		})
		// Motion only, after all of the still's random calls
		for (const w of waves) {
			w.swing = p.random(SWING_MIN, SWING_MAX) * (p.random(1) < 0.5 ? -1 : 1)
			w.offset = p.random(Math.PI / 4, (Math.PI * 3) / 4)
		}
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		ctx.fillStyle = "rgb(250, 250, 250)"
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.lineWidth = 1
		ctx.strokeStyle = "rgba(0, 0, 0, 0.0392)"
		for (const w of waves) {
			ctx.fillStyle = "#000"
			ctx.beginPath()
			ctx.rect(w.x, w.y, w.w, w.h)
			ctx.fill()
			ctx.stroke()
			// An empty or degenerate wave is left out
			if (w.steps < 3) continue
			const shift = w.swing * (Math.sin(phase + w.offset) - Math.sin(w.offset))
			ctx.fillStyle = "#fff"
			ctx.beginPath()
			for (let j = 0; j < w.steps; j++) {
				const xx = (Math.cos(w.freq * j + shift) * 0.5 + 0.5) * w.w
				if (j === 0) ctx.moveTo(w.x + xx, w.y)
				else ctx.lineTo(w.x + xx, w.y + j * unit)
			}
			ctx.closePath()
			ctx.fill()
			ctx.stroke()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "fabri/fabri_motion",
	})
}

new p5(sketch)
