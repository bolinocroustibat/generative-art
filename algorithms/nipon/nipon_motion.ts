import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of nipon: the same three fans of rays seen through the grid of cells, darkest
// wins. Each fan turns about its centre by one ray spacing per loop, one way or the other, so the
// rays slide behind the cell edges. At time 0 it is the still's picture; it loops.

// The short side of the canvas is 960 units
const REF_SHORT = 960

type Fan = {
	x: number
	y: number
	diag: number
	sub: number
	amp: number
	ang: number
	fill: string
	dir: number
}

const sketch = (p: p5) => {
	let seed: number
	// Palette: background, then the three fans
	let colors: string[] = []
	let ready = false
	let unit = 1
	let fans: Fan[] = []
	// The cells, inset by one unit: the fans show only inside them
	let cellClip = new Path2D()

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		colors = await getColorPalette()
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / REF_SHORT
		const W = p.width / unit
		const H = p.height / unit

		type Cell = { x: number; y: number; w: number; h: number }
		const bb = 16
		const rects: Cell[] = [{ x: bb, y: bb, w: W - bb * 2, h: H - bb * 2 }]
		const cc = p.floor(p.random(1000) * p.random(1) * p.random(1))
		for (let i = 0; i < cc; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const sub = p.floor(p.random(2, 5))
			const hor = p.random(1) < 0.5
			const ss = hor ? r.w / sub : r.h / sub
			if (ss > 5) {
				for (let j = 0; j < sub; j++) {
					if (hor) rects.push({ x: r.x + ss * j, y: r.y, w: ss, h: r.h })
					else rects.push({ x: r.x, y: r.y + ss * j, w: r.w, h: ss })
				}
				rects.splice(ind, 1)
			}
		}
		cellClip = new Path2D()
		const b = 1
		for (const r of rects) {
			cellClip.rect(
				(r.x + b) * unit,
				(r.y + b) * unit,
				(r.w - 2 * b) * unit,
				(r.h - 2 * b) * unit,
			)
		}

		const fills = [1, 2, 3].map((i) => colors[i % colors.length])
		fans = []
		for (let j = 0; j < 3; j++) {
			const diag = p.dist(0, 0, W, H) * 0.91
			const sub = p.floor(p.random(16, p.random(16, 80)))
			const amp = p.random(0.2, 0.7)
			const ang = p.random(p.TWO_PI)
			const xx = W * p.random(0.1, 0.9)
			const yy = H * p.random(0.1, 0.9)
			fans.push({ x: xx, y: yy, diag, sub, amp, ang, fill: fills[j], dir: 1 })
		}
		// Motion only, after all of the still's random calls
		for (const f of fans) f.dir = p.random(1) < 0.5 ? -1 : 1
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.globalCompositeOperation = "source-over"
		ctx.fillStyle = colors[0]
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.clip(cellClip)
		ctx.globalCompositeOperation = "darken"
		for (const f of fans) {
			const da = (Math.PI * 2) / f.sub
			const start = f.ang + (f.dir * da * phase) / (Math.PI * 2)
			const x = f.x * unit
			const y = f.y * unit
			const d = f.diag * unit
			const path = new Path2D()
			for (let i = 0; i < f.sub; i++) {
				const a1 = start + da * i
				const a2 = a1 + da * f.amp
				path.moveTo(x, y)
				path.lineTo(x + Math.cos(a1) * d, y + Math.sin(a1) * d)
				path.lineTo(x + Math.cos(a2) * d, y + Math.sin(a2) * d)
				path.closePath()
			}
			ctx.fillStyle = f.fill
			ctx.fill(path)
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "nipon/nipon_motion",
	})
}

new p5(sketch)
