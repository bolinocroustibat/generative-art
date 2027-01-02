import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of datitos: the same field of dials. Each dial's pointer swings back and forth,
// by an amount that a noise field spreads smoothly over the canvas, and its coloured edge arc
// swings the other way at its own pace. At time 0 it is the still's picture; it loops.

type Rgb = [number, number, number]
type Rgba = [number, number, number, number]

// A ring sector around (0, 0): its path, its colour and hatching gradients, its outline colour
type Sector = {
	path: Path2D
	fill: CanvasGradient
	hatch: CanvasGradient
	stroke: string
}

type Dial = {
	x: number
	y: number
	wedge: Sector | null
	tip: Path2D
	// The tip's fill: a colour, or the wedge's hatching when the still's p.fill skips it
	tipFill: string | CanvasGradient
	ring: Sector | null
	halo: Path2D
	haloFill: string
	dot: Path2D
	dotFill: string
	edge: Sector | null
	// Motion: swing of the pointer and of the edge arc, in radians, and their phases
	pointerAmp: number
	pointerPhi: number
	edgeAmp: number
	edgePhi: number
}

const FAINT: Rgba = [255, 255, 255, 4]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let ready = false
	let background = "#000"
	let dials: Dial[] = []
	const faintStroke = `rgba(255,255,255,${4 / 255})`

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const rgba = (col: readonly number[], alpha: number): string => {
		return `rgba(${col[0]},${col[1]},${col[2]},${alpha / 255})`
	}

	const rcol = (): Rgb => {
		return rgbColors[p.floor(p.random(rgbColors.length))]
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const back = rcol()
		background = rgba(back, 255)
		const ctx = p.drawingContext as CanvasRenderingContext2D

		// Noise frequencies and sizes are set for a 960 px span
		const span = p.min(p.width, p.height)
		const unit = span / 960

		const des1 = p.random(1000)
		const det1 = p.random(0.01) / unit
		const des2 = p.random(1000)
		const det2 = p.random(0.006) / unit
		const des3 = p.random(1000)
		const det3 = p.random(0.01) / unit
		const des4 = p.random(1000)
		const det4 = p.random(0.01) / unit

		// The still sets solid fills with p.fill, which skips a colour equal to the last one it
		// set: the tip then keeps the wedge's hatching, which was the last fill on the context
		let lastFill: Rgb | null = null
		const count = p.round((500 * p.width * p.height) / (span * span))
		dials = []
		for (let i = 0; i < count; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const d = 1 + p.noise(des2 + x * det2, des2 + y * det2) * 10
			const n = p.noise(des1 + x * det1 * d, des1 + y * det1 * d) ** 2
			const s = span * p.map(n, 0, 1, 0.0, 0.4)
			const amp = 1 + p.noise(des3 + x * det3, des3 + y * det3) * 1.8
			const col = rcol()

			const a = p.noise(des2 + x * det2, des2 + y * det2) * p.TAU * 2

			const wedge = sector(
				ctx,
				s,
				s * amp,
				a - 0.2,
				a + 0.2,
				rcol(),
				20,
				250,
				FAINT,
			)
			const tipColor = rcol()
			const tip = new Path2D()
			tip.moveTo(0, 0)
			tip.arc(0, 0, (s * amp) / 2, a - 0.02, a + 0.02)
			tip.closePath()
			let tipFill: string | CanvasGradient = rgba(tipColor, 255)
			if (lastFill && sameRgb(lastFill, tipColor) && wedge)
				tipFill = wedge.hatch

			const ring = sector(ctx, s, s * amp, 0, p.TAU, col, 180, 0, FAINT)
			const halo = new Path2D()
			halo.arc(0, 0, s * 0.07, 0, p.TAU)
			const dot = new Path2D()
			dot.arc(0, 0, s * 0.05, 0, p.TAU)
			lastFill = col

			const a1 = p.random(p.TAU)
			const a2 = a1 + p.HALF_PI * p.random(0.2, 1.2)
			const edgeColor = rcol()
			const edgeStroke: Rgba = [edgeColor[0], edgeColor[1], edgeColor[2], 40]
			const edge = sector(
				ctx,
				s * 0.6,
				s * 0.95,
				a1,
				a2,
				rcol(),
				200,
				0,
				edgeStroke,
			)

			dials.push({
				x,
				y,
				wedge,
				tip,
				tipFill,
				ring,
				halo,
				haloFill: rgba(col, 60),
				dot,
				dotFill: rgba(col, 255),
				edge,
				pointerAmp: p.map(
					p.noise(des4 + x * det4, des4 + y * det4),
					0,
					1,
					-1.4,
					1.4,
				),
				pointerPhi: 0,
				edgeAmp: 0,
				edgePhi: 0,
			})
		}

		// Motion only, after all of the still's random calls
		for (const dial of dials) {
			dial.pointerPhi = p.random(p.TAU)
			dial.edgeAmp = -Math.sign(dial.pointerAmp || 1) * p.random(0.25, 0.6)
			dial.edgePhi = p.random(p.TAU)
		}
		ready = true
	}

	const sameRgb = (a: Rgb, b: Rgb): boolean =>
		a[0] === b[0] && a[1] === b[1] && a[2] === b[2]

	// Ring sector between diameters s1 and s2 around (0, 0), fading from alpha alp1 to alp2.
	// Its hatching, thin radial quads with a faint stroke, is drawn as their average coverage.
	const sector = (
		ctx: CanvasRenderingContext2D,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: Rgb,
		alp1: number,
		alp2: number,
		stroke: Rgba,
	): Sector | null => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r1 <= 0 && r2 <= 0) return null
		const fill = ctx.createRadialGradient(0, 0, r1, 0, 0, r2)
		fill.addColorStop(0, rgba(col, alp1))
		fill.addColorStop(1, rgba(col, alp2))
		const path = new Path2D()
		path.arc(0, 0, r2, a1, a2)
		path.arc(0, 0, r1, a2, a1, true)
		path.closePath()

		// Quad edges sit 2 px apart on the outer radius, closer inside; shared edges are
		// stroked twice
		const rMax = p.max(r1, r2)
		const doubled = 1 - (1 - stroke[3] / 255) ** 2
		const coverage = (r: number): number =>
			doubled * p.min(1, rMax / p.max(r, 0.5) / 2)
		const hatch = ctx.createRadialGradient(0, 0, r1, 0, 0, r2)
		hatch.addColorStop(0, rgba(stroke, coverage(r1) * 255))
		hatch.addColorStop(1, rgba(stroke, coverage(r2) * 255))
		return { path, fill, hatch, stroke: rgba(stroke, stroke[3]) }
	}

	const drawSector = (ctx: CanvasRenderingContext2D, sec: Sector): void => {
		ctx.fillStyle = sec.fill
		ctx.fill(sec.path)
		ctx.fillStyle = sec.hatch
		ctx.fill(sec.path)
		ctx.strokeStyle = sec.stroke
		ctx.stroke(sec.path)
	}

	p.draw = (): void => {
		if (!ready) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = background
		ctx.fillRect(0, 0, p.width, p.height)
		ctx.lineWidth = 1
		for (const dial of dials) {
			const pa =
				dial.pointerAmp *
				(Math.sin(phase + dial.pointerPhi) - Math.sin(dial.pointerPhi))
			const pc = Math.cos(pa)
			const ps = Math.sin(pa)
			ctx.setTransform(pc, ps, -ps, pc, dial.x, dial.y)
			if (dial.wedge) drawSector(ctx, dial.wedge)
			ctx.fillStyle = dial.tipFill
			ctx.fill(dial.tip)
			ctx.strokeStyle = faintStroke
			ctx.stroke(dial.tip)

			ctx.setTransform(1, 0, 0, 1, dial.x, dial.y)
			if (dial.ring) drawSector(ctx, dial.ring)
			ctx.strokeStyle = faintStroke
			ctx.fillStyle = dial.haloFill
			ctx.fill(dial.halo)
			ctx.stroke(dial.halo)
			ctx.fillStyle = dial.dotFill
			ctx.fill(dial.dot)
			ctx.stroke(dial.dot)

			if (dial.edge) {
				const ea =
					dial.edgeAmp *
					(Math.sin(phase + dial.edgePhi) - Math.sin(dial.edgePhi))
				const ec = Math.cos(ea)
				const es = Math.sin(ea)
				ctx.setTransform(ec, es, -es, ec, dial.x, dial.y)
				drawSector(ctx, dial.edge)
			}
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "datitos/datitos_motion",
	})
}

new p5(sketch)
