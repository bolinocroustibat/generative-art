import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of remove: the same nested rectangles under a pyramid shading and trails of small
// rectangles. The nested rectangles scroll slowly inward, one ring per loop: each ring shrinks to
// the place of the next one while its color moves on to that ring's color, the innermost ring
// vanishes and a new one comes in from the edge. The shading and the trails stay in place. At
// time 0 it is the still's picture; it loops.

type Rect = { x: number; y: number; w: number; h: number }

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ready = false
	let ctx: CanvasRenderingContext2D
	let overlay: HTMLCanvasElement
	// The nested rectangles: their count, exponent and colors (start and step)
	let frame: Rect
	let sub = 1
	let exp = 1
	let ic = 0
	let dc = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		getColor(p.random(colors.length))

		overlay = document.createElement("canvas")
		overlay.width = p.width
		overlay.height = p.height
		const g = overlay.getContext("2d") as CanvasRenderingContext2D
		g.lineWidth = 1
		g.strokeStyle = `rgba(0, 0, 0, ${4 / 255})`

		// A single rectangle covers the canvas
		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		frame = rects[0]

		for (const r of rects) {
			getColor(p.random(colors.length))
			const cx = r.x + r.w * 0.5
			const cy = r.y + r.h * 0.5
			sub = p.floor(p.random(1, 80))
			ic = p.random(colors.length)
			p.random(0.05)
			dc = p.random(colors.length * 2)
			exp = p.random(0.5, 1)
			// Pyramid shading: each triangle's alpha goes from a0 at the center to a1 along its edge
			const corners: [number, number, number, number, number, number][] = [
				[90, 0, r.x, r.y + r.h, r.x + r.w, r.y + r.h],
				[50, 10, r.x + r.w, r.y, r.x + r.w, r.y + r.h],
				[60, 0, r.x, r.y, r.x, r.y + r.h],
				[30, 0, r.x, r.y, r.x + r.w, r.y],
			]
			for (const [a0, a1, x1, y1, x2, y2] of corners) {
				// The foot of the perpendicular from the center to the edge
				const ex = x2 - x1
				const ey = y2 - y1
				const t = ((cx - x1) * ex + (cy - y1) * ey) / (ex * ex + ey * ey)
				const shade = g.createLinearGradient(cx, cy, x1 + ex * t, y1 + ey * t)
				shade.addColorStop(0, `rgba(0, 0, 0, ${a0 / 255})`)
				shade.addColorStop(1, `rgba(0, 0, 0, ${a1 / 255})`)
				g.fillStyle = shade
				g.beginPath()
				g.moveTo(cx, cy)
				g.lineTo(x1, y1)
				g.lineTo(x2, y2)
				g.closePath()
				g.fill()
			}
		}

		for (const r of rects) {
			const ms = p.random(0.05, 0.5)
			const cc = p.floor(p.random(10, 30))
			for (let j = 0; j < cc; j++) {
				const count = p.floor(p.random(20, p.random(20, 220)))
				p.random(1, 50)
				const ic2 = p.random(colors.length)
				const dc2 = 3 + p.random(0.03)

				const w1 = p.random(ms * 0.05, ms)
				const w2 = p.random(ms * 0.05, ms)
				const h1 = p.random(ms * 0.05, ms)
				const h2 = p.random(ms * 0.05, ms)
				const x1 = r.x + r.w * p.random(p.random(0.5), p.random(0.5, 1))
				const x2 = r.x + r.w * p.random(p.random(0.5), p.random(0.5, 1))
				const y1 = r.y + r.h * p.random(p.random(0.5), p.random(0.5, 1))
				const y2 = r.y + r.h * p.random(p.random(0.5), p.random(0.5, 1))

				for (let i = 0; i < count; i++) {
					const ww = r.w * p.map(i, 0, count - 1, w1, w2)
					const hh = r.h * p.map(i, 0, count - 1, h1, h2)
					const xx = p.map(i, 0, count - 1, x1, x2)
					const yy = p.map(i, 0, count - 1, y1, y2)
					g.fillStyle = getColor(dc2 * i + ic2)
					g.fillRect(xx - ww / 2, yy - hh / 2, ww, hh)
					g.strokeRect(xx - ww / 2, yy - hh / 2, ww, hh)
				}
			}
		}
		ready = true
	}

	// The palette as a loop, read at a fractional position
	const getColor = (value: number): string => {
		const n = rgbColors.length
		const v = ((value % n) + n) % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const f = v % 1
		const r = c1[0] + (c2[0] - c1[0]) * f
		const gr = c1[1] + (c2[1] - c1[1]) * f
		const b = c1[2] + (c2[2] - c1[2]) * f
		return `rgb(${r}, ${gr}, ${b})`
	}

	p.draw = (): void => {
		if (!ready) return
		const s = loopPhase(p) / p.TWO_PI
		const r = frame
		const cx = r.x + r.w * 0.5
		const cy = r.y + r.h * 0.5
		// The color step that gives the same colors at whole rings, with the least change between them
		const n = colors.length
		const step = dc - n * Math.round(dc / n)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.lineWidth = 1
		ctx.strokeStyle = `rgba(0, 0, 0, ${4 / 255})`
		// Ring k sits at position k + s; the one coming in from the edge (k = -1) covers the canvas
		for (let k = -1; k < sub; k++) {
			const u = k + s
			const sca = u <= 0 ? 1 : 1 - (u / sub) ** exp
			if (sca <= 0) break
			ctx.fillStyle = getColor(step * u + ic)
			const w = r.w * sca
			const h = r.h * sca
			ctx.fillRect(cx - w / 2, cy - h / 2, w, h)
			ctx.strokeRect(cx - w / 2, cy - h / 2, w, h)
		}
		ctx.drawImage(overlay, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "remove_motion",
	})
}

new p5(sketch)
