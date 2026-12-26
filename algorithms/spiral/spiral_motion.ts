import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	LOOP_SECONDS,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Wedge = {
	r1: number
	r2: number
	a1: number
	a2: number
	c1: p5.Color
	c2: p5.Color
	ring: number
}

// Moving version of spiral: the same wedges turn one full turn every two 8-second loops, and the
// outer rings swing ahead and back, so the spiral winds and unwinds. The random colors leave the
// wedges no symmetry, so the picture comes back only after the full turn: it loops over 16 s.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let backgroundColor: p5.Color
	let wedges: Wedge[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		colors = await getColorPalette()
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		backgroundColor = rcol()
		wedges = []

		const diag = p.width * 1.8
		const res = p.int(3 + p.random(60) * p.random(1) * p.random(1))
		const da = p.TWO_PI / res
		const sub = p.int(p.random(2, 200))
		const turn = da * p.int(p.random(-30, 30))

		for (let j = 0; j < sub; j++) {
			const r1 = p.map(j, 0, sub, 0, diag)
			const r2 = p.map(j + 4, 0, sub, 0, diag)
			const ang = p.map(j, 0, sub - 1, 0, turn)
			for (let i = 0; i < res; i++) {
				wedges.push({
					r1,
					r2,
					a1: ang + da * i,
					a2: ang + da * i + da,
					c1: rcol(),
					c2: rcol(),
					ring: j,
				})
			}
		}
		ready = true
	}

	const rcol = (): p5.Color => {
		return p.color(colors[p.floor(p.random(colors.length))])
	}

	// Each wedge fades from c1 to c2 in 6 steps, as in the still
	const drawWedge = (
		cx: number,
		cy: number,
		r1: number,
		r2: number,
		a1: number,
		a2: number,
		c1: p5.Color,
		c2: p5.Color,
	): void => {
		const steps = 6
		for (let s = 0; s < steps; s++) {
			const t0 = s / steps
			const t1 = (s + 1) / steps
			const aa1 = p.lerp(a1, a2, t0)
			const aa2 = p.lerp(a1, a2, t1)
			p.fill(p.lerpColor(c1, c2, (t0 + t1) / 2))
			p.beginShape()
			p.vertex(cx + p.cos(aa1) * r1, cy + p.sin(aa1) * r1)
			p.vertex(cx + p.cos(aa1) * r2, cy + p.sin(aa1) * r2)
			p.vertex(cx + p.cos(aa2) * r2, cy + p.sin(aa2) * r2)
			p.vertex(cx + p.cos(aa2) * r1, cy + p.sin(aa2) * r1)
			p.endShape(p.CLOSE)
		}
	}

	p.draw = (): void => {
		if (!ready) return

		const phase = loopPhase(p, LOOP_SECONDS * 2)
		const swing = Math.sin(phase * 2)
		const cx = p.width * 0.5
		const cy = p.height * 0.5
		p.background(backgroundColor)
		p.noStroke()

		for (const wedge of wedges) {
			const spin = phase + swing * wedge.ring * 0.006
			drawWedge(
				cx,
				cy,
				wedge.r1,
				wedge.r2,
				wedge.a1 + spin,
				wedge.a2 + spin,
				wedge.c1,
				wedge.c2,
			)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "spiral/spiral_motion",
	})
}

new p5(sketch)
