import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in an 800 x 800 space, scaled to the canvas
const DESIGN_SIZE = 800

type Disc = {
	x: number
	y: number
	d: number
	gray: number
	a1: number
	a2: number
	cc: number
	r1: number
	arcColors: p5.Color[]
	arcWeights: number[]
	core: p5.Color
	// Motion: a small orbit, and swings of the black and white arc and of the colored ring
	orbit: number
	orbitPhase: number
	arcSwing: number
	ringSwing: number
	swingPhase: number
}

type Cross = {
	x: number
	y: number
	d: number
	a: number
	s: number
	color: p5.Color
	turn: number
}

// Moving version of amoaluciana: the same discs drift on small slow orbits, their black and white
// rim swings back and forth while the colored ring swings the other way, and the small crosses
// turn a quarter turn per loop (their symmetry step). The striped background stays still. Every
// term is zero at time 0, so it starts on the still's picture, and it loops over 8 s.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let background: p5.Image | null = null
	let discs: Disc[] = []
	let crosses: Cross[] = []
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const mcol = (): p5.Color => p.lerpColor(rcol(), rcol(), p.random(1))

	// Spends the random calls in the still's order, paints the background once and keeps it
	const build = (): void => {
		p.randomSeed(seed)
		unit = p.min(p.width, p.height) / DESIGN_SIZE
		// Same density as the square
		const area = (p.width * p.height) / p.min(p.width, p.height) ** 2

		p.strokeCap(p.ROUND)
		p.background(mcol())
		const sep = p.floor(p.random(8, 30)) * unit
		p.strokeWeight(sep * p.random(0.2, 0.5))
		p.stroke(255, 80)
		for (let i = -p.random(sep); i < p.width + p.height; i += sep) {
			p.line(-2, i, i, -2)
		}
		background = p.get()

		discs = []
		for (let j = 0; j < 220 * area; j++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const d = p.random(10, p.random(80, 420) * p.random(1)) * unit
			const gray = p.random(220, 240)
			const a1 = p.random(p.TWO_PI)
			const a2 = a1 + p.random(p.TWO_PI)
			const cc = p.floor(p.random(3, 9))
			const r1 = p.random(0.56, 0.72)
			const arcColors: p5.Color[] = []
			const arcWeights: number[] = []
			for (let i = 0; i < cc; i++) {
				arcColors.push(rcol())
				arcWeights.push(d * p.random(0.04, 0.12))
			}
			const core = mcol()
			discs.push({
				x,
				y,
				d,
				gray,
				a1,
				a2,
				cc,
				r1,
				arcColors,
				arcWeights,
				core,
				orbit: 0,
				orbitPhase: 0,
				arcSwing: 0,
				ringSwing: 0,
				swingPhase: 0,
			})
		}

		crosses = []
		for (let i = 0; i < 100 * area; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const d = p.random(3, 20) * unit
			const a = p.random(p.TWO_PI)
			const s = p.random(0.2, 0.5)
			crosses.push({ x, y, d, a, s, color: rcol(), turn: 0 })
		}

		// Motion-only values, drawn after all of the still's
		for (const disc of discs) {
			disc.orbit = p.random(3, 10) * unit
			disc.orbitPhase = p.random(p.TWO_PI)
			disc.arcSwing = p.random(0.3, 0.8) * (p.random(1) < 0.5 ? -1 : 1)
			disc.ringSwing = -disc.arcSwing * p.random(0.4, 1)
			disc.swingPhase = p.random(p.TWO_PI)
		}
		for (const cross of crosses) {
			cross.turn = p.random(1) < 0.5 ? -1 : 1
		}
	}

	p.draw = (): void => {
		if (!background) return
		const loop = loopPhase(p)

		p.image(background, 0, 0, p.width, p.height)
		p.strokeCap(p.ROUND)

		for (const disc of discs) {
			const { d } = disc
			const x =
				disc.x +
				(Math.cos(loop + disc.orbitPhase) - Math.cos(disc.orbitPhase)) *
					disc.orbit
			const y =
				disc.y +
				(Math.sin(loop + disc.orbitPhase) - Math.sin(disc.orbitPhase)) *
					disc.orbit
			const swing = Math.sin(loop + disc.swingPhase) - Math.sin(disc.swingPhase)

			p.noFill()
			p.stroke(0, 8)
			for (let i = 5; i >= 1; i--) {
				p.strokeWeight(i * unit)
				p.ellipse(x, y, d, d)
			}
			p.noStroke()
			p.fill(disc.gray)
			p.ellipse(x, y, d, d)

			p.stroke(0, 40)
			p.strokeWeight(d * 0.005)
			p.line(x - d * 0.34, y - d * 0.34, x + d * 0.34, y + d * 0.34)
			p.line(x + d * 0.34, y - d * 0.34, x - d * 0.34, y + d * 0.34)
			const arcTurn = swing * disc.arcSwing
			const a1 = disc.a1 + arcTurn
			const a2 = disc.a2 + arcTurn
			p.stroke(0)
			p.strokeWeight(d * 0.01)
			p.arc(x, y, d * 0.92, d * 0.92, a1, a2)
			p.stroke(255)
			p.arc(x, y, d * 0.92, d * 0.92, a2, a1 + p.TWO_PI)
			const ang = p.PI * 1.5 + swing * disc.ringSwing
			const da = p.TWO_PI / disc.cc
			p.strokeCap(p.SQUARE)
			p.noFill()
			const r1 = disc.r1
			for (let i = 0; i < disc.cc; i++) {
				p.stroke(disc.arcColors[i])
				p.strokeWeight(disc.arcWeights[i])
				p.arc(x, y, d * r1, d * r1, da * i + ang, da * (i + 1) + ang)
			}
			p.noStroke()
			p.fill(0, 20)
			p.ellipse(x, y, d * 0.4, d * 0.4)
			p.fill(disc.core)
			p.ellipse(x, y, d * 0.35, d * 0.35)
			p.fill(255, 80)
			p.ellipse(x + d * 0.05, y - d * 0.05, d * 0.13, d * 0.13)
			p.ellipse(x + d * 0.05, y - d * 0.05, d * 0.08, d * 0.08)
		}

		for (const c of crosses) {
			const a = c.a + (loop / 4) * c.turn
			p.noFill()
			p.stroke(0, 8)
			for (let j = 5; j >= 1; j--) {
				p.strokeWeight(j * unit)
				cross(c.x, c.y, c.d, a, c.s)
			}
			p.noStroke()
			p.fill(c.color)
			cross(c.x, c.y, c.d, a, c.s)
		}
	}

	const cross = (
		x: number,
		y: number,
		d: number,
		a: number,
		s: number,
	): void => {
		const r = d * 0.5
		const sep = r * s
		const r2 = p.dist(sep, 0, 0, sep)
		const da = p.TWO_PI / 4
		p.beginShape()
		for (let i = 0; i < 4; i++) {
			const ang = a + da * i
			p.vertex(x + p.cos(ang - p.PI / 4) * r2, y + p.sin(ang - p.PI / 4) * r2)
			const sx = p.cos(ang - p.PI / 2) * sep
			const sy = p.sin(ang - p.PI / 2) * sep
			const xx = x + p.cos(ang) * r
			const yy = y + p.sin(ang) * r
			p.vertex(xx + sx, yy + sy)
			p.vertex(xx - sx, yy - sy)
		}
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "amoaluciana/amoaluciana_motion",
	})
}

new p5(sketch)
