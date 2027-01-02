import p5 from "p5"
import {
	getCanvasDimensions,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 600 x 600 space
const BASE = 600

// Moving version of espirales: the same growing polygons in faint black lines. The whole spiral
// turns by one symmetry step of its polygon per loop while the turn between neighbours swells
// and eases back, so the moiré rings drift and re-form. At time 0 it is the still's picture; it
// loops.
// Drawn at a pixel density of 2: the lines are as thin as a pixel and the moiré needs them.
const sketch = (p: p5) => {
	let seed: number
	let unit = 1
	let ang0 = 0
	let des = 0
	let cant = 3
	let count = 0
	let swell = 0
	let cx = 0
	let cy = 0
	let ready = false

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		build()
	}

	// The still's random calls, in the same order
	const build = (): void => {
		p.randomSeed(seed)
		unit = p.min(p.width / BASE, p.height / BASE)
		const w = p.width / unit
		const h = p.height / unit
		cx = w / 2
		cy = h / 2
		ang0 = p.random(p.TWO_PI)
		des = p.random(0.001, 0.1)
		cant = p.floor(p.random(3, 16))
		count = Math.ceil(p.dist(0, 0, w, h))
		// Motion only: how much the turn between neighbours swells at half the loop
		swell = des * p.random(0.004, 0.008)
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		const da = p.TWO_PI / cant
		const base = ang0 + phase * da
		const step = des + (swell * (1 - Math.cos(phase))) / 2
		ctx.save()
		ctx.fillStyle = "#fff"
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.scale(unit, unit)
		ctx.strokeStyle = "rgba(0, 0, 0, 0.0784)"
		ctx.lineWidth = 1
		ctx.lineCap = "round"
		ctx.lineJoin = "round"
		// Each polygon is stroked on its own, so overlapping polygons darken each other
		for (let i = 0; i < count; i++) {
			const rad = i / 2
			const ang = base + step * i
			ctx.beginPath()
			for (let k = 0; k < cant; k++) {
				const a = ang + da * k
				const x = cx + Math.cos(a) * rad
				const y = cy + Math.sin(a) * rad
				if (k === 0) ctx.moveTo(x, y)
				else ctx.lineTo(x, y)
			}
			ctx.closePath()
			ctx.stroke()
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "espirales_motion",
	})
}

new p5(sketch)
