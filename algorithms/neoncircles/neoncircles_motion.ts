import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Arc = {
	start: number
	stop: number
	weight: number
	color: string
}

type Ring = {
	radius: number
	arcs: Arc[]
	// Whole turns per loop (±1), or 0 for a ring that swings back and forth
	turns: number
	swing: number
	offset: number
}

// Moving version of neoncircles: the same concentric rings, whole, dashed in powers of two
// or broken into random arcs, glowing on a dark background. Each broken or dashed ring
// either makes a whole turn per loop, one way or the other, or swings back and forth.
// At time 0 it is the still's picture; it loops seamlessly.
// Drawn in a 600 x 600 space
const BASE = 600

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rings: Ring[] = []
	let layer: p5.Graphics | null = null
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		layer = p.createGraphics(p.width, p.height)
		layer.pixelDensity(1)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	// The same draw as getRandomColor, kept as a CSS string for the canvas
	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// Spends the random calls in the still's order, then draws the motion of each ring
	const build = (): void => {
		p.randomSeed(seed)
		rings = []
		const dim = BASE * p.random(0.5, 0.9)
		const tt = p.random(28, 50)
		for (let i = dim; i > 0; i -= tt) {
			const weight = tt / p.random(3, 20)
			const color = rcol()
			const arcs: Arc[] = []
			const t = p.floor(p.random(3))
			if (t === 0) arcs.push({ start: 0, stop: p.TWO_PI, weight, color })
			if (t === 1) {
				const c = 2 ** p.floor(p.random(6))
				const da = p.TWO_PI / (c * 2)
				for (let j = 0; j < c; j++) {
					arcs.push({
						start: da * 2 * j,
						stop: da * 2 * j + da,
						weight,
						color: rcol(),
					})
				}
			}
			if (t === 2) {
				const ang = p.random(p.TWO_PI)
				let da = 0
				let da2 = p.random(p.PI * 0.75)
				const arcColor = rcol()
				while (da < p.TWO_PI) {
					arcs.push({
						start: da + ang,
						stop: da2 + ang,
						weight: tt / p.random(3, 20),
						color: arcColor,
					})
					da = da2
					da2 += p.random(p.PI * 0.75)
				}
			}
			rings.push({ radius: i / 2, arcs, turns: 0, swing: 0, offset: 0 })
		}
		for (const ring of rings) {
			if (p.random(1) < 0.6) {
				ring.turns = p.random(1) < 0.5 ? 1 : -1
			} else {
				ring.swing = p.random(0.4, 1.4)
				ring.offset = p.random(p.TWO_PI)
			}
		}
		ready = true
	}

	const angleOf = (ring: Ring, phase: number): number => {
		if (ring.turns !== 0) return ring.turns * phase
		return ring.swing * (Math.sin(phase + ring.offset) - Math.sin(ring.offset))
	}

	// The rings are drawn once on a transparent layer, which goes on the canvas twice:
	// blurred into a glow, then sharp on top
	p.draw = (): void => {
		if (!ready || !layer) return
		const phase = loopPhase(p)
		const unit = p.min(p.width, p.height) / BASE
		const g = layer.drawingContext as CanvasRenderingContext2D
		g.setTransform(1, 0, 0, 1, 0, 0)
		g.clearRect(0, 0, p.width, p.height)
		g.translate(p.width / 2, p.height / 2)
		g.scale(unit, unit)
		g.lineCap = "butt"
		for (const ring of rings) {
			const spin = angleOf(ring, phase)
			for (const arc of ring.arcs) {
				g.strokeStyle = arc.color
				g.lineWidth = arc.weight
				g.beginPath()
				g.arc(0, 0, ring.radius, arc.start + spin, arc.stop + spin)
				g.stroke()
			}
		}

		p.background("#322A2A")
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		// A blur radius r spreads like a Gaussian of about 1.1 r
		ctx.filter = `blur(${3.3 * unit}px)`
		ctx.drawImage(layer.elt as HTMLCanvasElement, 0, 0)
		ctx.filter = "none"
		ctx.drawImage(layer.elt as HTMLCanvasElement, 0, 0)
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "neoncircles/neoncircles_motion",
	})
}

new p5(sketch)
