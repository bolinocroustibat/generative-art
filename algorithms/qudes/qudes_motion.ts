import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { gradientQuad, midpoint } from "../../helpers/qudes.ts"

// Moving version of qudes: the same quadtree of cells. The noise that turns each cell's bar
// moves along a small circle, and each bar turns back and forth from its angle by as much as
// that noise changes, so neighbouring bars sway together. At time 0 it is the still's picture;
// it loops.

// Radius of the circle the angle noise moves along, in noise units
const ANGLE_RADIUS = 0.03

type Rect = { x: number; y: number; w: number; h: number }

type Bar = {
	x: number
	y: number
	w: number
	h: number
	angle: number
	// Angle noise coordinates at time 0
	nx: number
	ny: number
	fill: string
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let unit = 1
	let bars: Bar[] = []
	// Everything but the bars
	let layer: HTMLCanvasElement | null = null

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

	const build = (): void => {
		ready = false
		bars = []
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		// Drawn in a space 960 units on the short side, scaled to the canvas
		unit = p.min(p.width, p.height) / 960
		const width = p.width / unit
		const height = p.height / unit

		p.push()
		p.scale(unit)
		p.background(rcol())

		// Quadtree: cells split while they are larger than a noise-driven size,
		// until the first 10 cells of the list are kept
		const rects: Rect[] = [{ x: 10, y: 10, w: width - 20, h: height - 20 }]
		const det = p.random(0.6, 1) * 0.001
		const des = p.random(1000)
		for (let i = 0; i < 10 && i < rects.length; i++) {
			const r = rects[i]
			const val =
				(p.noise(des + r.x * det, des + r.y * det) + p.random(0.1)) ** 1.8
			const ss = (r.w * 0.5) ** 1.2
			if (2 + val * 500 > ss) continue
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: mw, h: mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: mh })
			rects.splice(i--, 1)
		}

		const detAngle = p.random(0.001)
		const desAngle = p.random(10000)
		const detAmp = p.random(0.001)
		const desAmp = p.random(10000)

		p.noStroke()
		for (const r of rects) {
			if (p.random(1) < 0.8) {
				p.fill(0, 10)
				p.rect(r.x + 2, r.y + 2, r.w - 2, r.h - 2)
				p.fill(rcol())
				p.rect(r.x + 1, r.y + 1, r.w - 2, r.h - 2)
				// Faint darkening toward the bottom of the cell
				gradientQuad(
					ctx,
					[
						{ x: r.x, y: r.y },
						{ x: r.x + r.w, y: r.y },
						{ x: r.x + r.w, y: r.y + r.h },
						{ x: r.x, y: r.y + r.h },
					],
					{ x: r.x, y: r.y },
					{ x: r.x, y: r.y + r.h },
					"rgba(0,0,0,0)",
					`rgba(0,0,0,${4 / 255})`,
				)

				const sep = p.random(20, 40)
				const cc = p.floor(p.min(r.w, r.h) / sep)
				p.fill(rcol())
				if (p.random(1) < 0.2) {
					let s1 = sep
					let s2 = sep * p.random(0.6)
					if (p.random(1) < 0.5) s2 = sep
					if (p.random(1) < 0.5) s1 = 0
					if (p.random(1) < 0.5) s2 = 0
					const prob = p.random(0.2, 0.8)
					p.rectMode(p.CENTER)
					for (let k = 1; k < cc - 1; k++) {
						for (let j = 1; j < cc - 1; j++) {
							const sss = p.random(1) < prob ? s1 : s2
							p.rect(r.x + (j + 0.5) * sep, r.y + (k + 0.5) * sep, sss, sss)
						}
					}
					p.rectMode(p.CORNER)
				}
			}

			if (p.random(1) < 0.4) {
				p.fill(rcol())
				p.ellipse(r.x + r.w * 0.5, r.y + r.h * 0.5, r.w * 0.8, r.h * 0.8)
			}
			if (p.random(1) < 0.4) {
				p.fill(rcol())
				p.ellipse(r.x + r.w * 0.5, r.y + r.h * 0.5, r.w * 0.2, r.h * 0.2)
			}

			if (p.random(1) < 0.7) {
				const p1 = { x: p.lerp(r.x, r.x + r.w, p.random(0.1, 0.9)), y: r.y }
				const p2 = {
					x: r.x + r.w,
					y: p.lerp(r.y, r.y + r.h, p.random(0.1, 0.9)),
				}
				const p3 = {
					x: p.lerp(r.x, r.x + r.w, p.random(0.1, 0.9)),
					y: r.y + r.h,
				}
				const p4 = { x: r.x, y: p.lerp(r.y, r.y + r.h, p.random(0.1, 0.9)) }
				const dx = p.random(1.8)
				const dy = p.random(1.8)
				p.fill(0, p.random(14))
				p.quad(
					p1.x + dx,
					p1.y + dy,
					p2.x + dx,
					p2.y + dy,
					p3.x + dx,
					p3.y + dy,
					p4.x + dx,
					p4.y + dy,
				)

				const c1 = rcol()
				const c2 = p
					.lerpColor(p.color(c1), p.color(rcol()), p.random(0.05))
					.toString()
				gradientQuad(
					ctx,
					[p1, p2, p3, p4],
					midpoint(p1, p2),
					midpoint(p3, p4),
					c1,
					c2,
				)
			}

			if (p.random(1) < 0.8) {
				const dx = p.random(1.8)
				const dy = p.random(1.8)
				p.fill(0, p.random(14))
				p.ellipse(
					r.x + r.w * 0.5 + dx,
					r.y + r.h * 0.5 + dy,
					r.w * 0.01,
					r.h * 0.01,
				)
				rcol()
			}

			// Bar rotated by a noise angle that snaps toward multiples of 45 degrees
			let angle =
				p.noise(desAngle + r.x * detAngle, desAngle + r.y * detAngle) *
				p.TAU *
				4
			const modAngle = angle % (p.HALF_PI * 0.5)
			const va = p.map(modAngle, 0, p.HALF_PI * 0.5, -1, 1) ** 30
			angle -= modAngle * va
			let sca = p.noise(desAmp + r.x * detAmp, desAmp + r.y * detAmp) * 10 - 4
			sca = p.constrain(sca, 0, 1) ** p.random(0.5)
			bars.push({
				x: r.x + r.w * 0.5,
				y: r.y + r.h * 0.5,
				w: r.w * 0.6 * sca,
				h: r.h * 0.06 * sca,
				angle,
				nx: desAngle + r.x * detAngle,
				ny: desAngle + r.y * detAngle,
				fill: rcol(),
			})
		}
		p.pop()

		if (!layer) layer = document.createElement("canvas")
		layer.width = p.width
		layer.height = p.height
		layer.getContext("2d")?.drawImage(ctx.canvas, 0, 0)
		ready = true
	}

	p.draw = (): void => {
		if (!ready || !layer) return
		const phase = loopPhase(p)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(layer, 0, 0)
		const ox = ANGLE_RADIUS * Math.sin(phase)
		const oz = ANGLE_RADIUS * (1 - Math.cos(phase))
		for (const b of bars) {
			if (b.w <= 0) continue
			// The still's angle, turned by how far the noise has moved since time 0
			const turn =
				(p.noise(b.nx + ox, b.ny, oz) - p.noise(b.nx, b.ny)) * Math.PI * 8
			const c = Math.cos(b.angle + turn) * unit
			const s = Math.sin(b.angle + turn) * unit
			ctx.setTransform(c, s, -s, c, b.x * unit, b.y * unit)
			ctx.fillStyle = b.fill
			ctx.fillRect(-b.w * 0.5, -b.h * 0.5, b.w, b.h)
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "qudes/qudes_motion",
	})
}

new p5(sketch)
