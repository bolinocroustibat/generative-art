import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of circlesalpha: the same grid and the same sets of translucent concentric circles
// mirrored into the four corners. Each set breathes in radius, its phase set by its distance to the
// center of the canvas, so the breathing spreads out like a slow wave. At time 0 it is the still's
// picture; it loops.

// Share of its radius by which a set of circles breathes
const BREATH = 0.08

type CircleSet = {
	x: number
	y: number
	s: number
	rings: number
	stroke: string
	fill: string
	offset: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let sets: CircleSet[] = []
	let dw = 2
	let dh = 2

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		sets = []

		const points: { x: number; y: number }[] = []

		dw = p.floor(p.random(2, p.random(20)))
		dh = p.floor(p.random(2, p.random(20)))

		for (let j = 0; j <= dh; j++) {
			const yy = p.map(j, 0, dh, 0, p.height)
			for (let i = 0; i <= dw; i++) {
				const xx = p.map(i, 0, dw, 0, p.width)
				points.push({ x: xx, y: yy })
			}
		}

		const sw = p.width / dw
		const sh = p.height / dh

		const maxStroke = p.random(p.random(256))
		const c = p.floor(p.random(80) * p.random(0.1, 1))
		const maxDist = Math.hypot(p.width, p.height) / 2
		for (let i = 0; i < c; i++) {
			const pt = points[p.floor(p.random(points.length))]
			const s =
				p.random(1) < 0.5
					? sw * p.floor(p.random(1, dw))
					: sh * p.floor(p.random(1, dh))
			const rings = p.floor(p.random(5, 10))
			const strokeAlpha = p.random(maxStroke) * p.random(1)
			const col = p.color(colors[p.floor(p.random(colors.length))])
			const d = Math.hypot(pt.x - p.width / 2, pt.y - p.height / 2)
			sets.push({
				x: pt.x,
				y: pt.y,
				s,
				rings,
				stroke: `rgba(255,255,255,${strokeAlpha / 255})`,
				fill: `rgba(${p.red(col)},${p.green(col)},${p.blue(col)},${20 / 255})`,
				offset: (d / maxDist) * Math.PI * 2,
			})
		}
	}

	p.draw = (): void => {
		const phase = loopPhase(p)
		p.background(0)

		p.stroke(255, 40)
		p.strokeWeight(1)
		for (let i = 0; i <= dw; i++) {
			const xx = p.map(i, 0, dw, 0, p.width)
			p.line(xx, 0, xx, p.height)
		}
		for (let i = 0; i <= dh; i++) {
			const yy = p.map(i, 0, dh, 0, p.height)
			p.line(0, yy, p.width, yy)
		}

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.lineWidth = 1
		const w = p.width
		const h = p.height
		for (const set of sets) {
			const { x, y } = set
			// Zero at time 0, back to zero after a whole loop
			const scale =
				1 + BREATH * (Math.sin(phase - set.offset) + Math.sin(set.offset))
			ctx.fillStyle = set.fill
			ctx.strokeStyle = set.stroke
			for (let j = 0; j < set.rings; j++) {
				const r = (set.s * scale * (1 - j / set.rings)) / 2
				for (const [cx, cy] of [
					[x, y],
					[w - x, y],
					[w - x, h - y],
					[x, h - y],
				]) {
					ctx.beginPath()
					ctx.arc(cx, cy, r, 0, Math.PI * 2)
					ctx.fill()
					ctx.stroke()
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "circlesalpha_motion",
	})
}

new p5(sketch)
