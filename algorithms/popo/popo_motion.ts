import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// A radial gradient's inner and outer colors
type Fade = [string, string]

type Face = {
	x: number
	y: number
	s: number
	da: number
	// Halo sectors but the last, grouped by gradient: they do not overlap, so their order does
	// not matter
	sectors: Map<string, { fade: Fade; starts: number[] }>
	// The last sector, drawn after the fill color its loop sets last, as in the still: a fill
	// equal to that color then keeps the last gradient, which p5 does not replace
	lastFill: string
	lastStart: number
	lastFade: Fade
	body: string
	beamAngle: number
	beamAmp: number
	beamFade: Fade
	glowFade: Fade
	shade1Fade: Fade
	shade2Fade: Fade
	div: number
	petals: string
	ring: string
	inv: boolean
	dd: number
	ss: number
	d1: number
	d2: number
	smile: boolean
	// Motion: the halo and the beam swing with their own phase and reach, the petals turn
	haloPhase: number
	haloSwing: number
	beamPhase: number
	beamSwing: number
	petalTurn: number
}

// Moving version of popo: the same little faces over the same starfield. Each halo of rays rocks
// gently back and forth around its face, the thin beam sways on its own rhythm, and the petals
// behind each face turn by one step of their star per loop. At time 0 it is the still's picture;
// it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let k = 1
	let faces: Face[] = []
	// The starfield under the faces and the colored strips over them, drawn once
	let under: p5.Graphics | null = null
	let over: p5.Graphics | null = null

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

	const withAlpha = (col: string, alpha: number): string => {
		const c = p.color(col)
		return `rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${alpha / 255})`
	}

	const fade = (col: string, alp1: number, alp2: number): Fade => [
		withAlpha(col, alp1),
		withAlpha(col, alp2),
	]

	const layer = (): p5.Graphics => {
		const g = p.createGraphics(p.width, p.height)
		g.pixelDensity(1)
		return g
	}

	const fitted = (g: p5.Graphics): void => {
		g.translate((p.width - 960 * k) / 2, (p.height - 960 * k) / 2)
		g.scale(k)
	}

	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)
		k = p.max(p.width, p.height) / 960
		const W = 960
		const H = 960

		if (!under) under = layer()
		if (!over) over = layer()
		under.push()
		under.background(0)
		fitted(under)
		for (let i = 0; i < 10000; i++) {
			const c = p.color(rcol())
			c.setAlpha(p.random(200))
			under.stroke(c)
			under.point(p.random(W), p.random(H))
		}
		under.pop()

		const des = 5
		faces = []
		for (let i = 0; i < 400; i++) {
			let x = p.random(W + des)
			let y = p.random(H + des)
			const s =
				p.random(520) *
				p.random(1) *
				p.random(1 * p.random(1)) *
				p.random(0.5, 1)
			x -= x % des
			y -= y % des

			const ddd = p.floor(p.random(28, 65))
			const da = p.TWO_PI / ddd
			const sectors = new Map<string, { fade: Fade; starts: number[] }>()
			let lastFill = ""
			let lastFade: Fade = ["", ""]
			for (let j = 0; j < ddd; j++) {
				lastFill = rcol()
				const col = rcol()
				lastFade = fade(col, 200, 0)
				if (j === ddd - 1) break
				const group = sectors.get(col) ?? { fade: lastFade, starts: [] }
				group.starts.push(j * da)
				sectors.set(col, group)
			}
			const body = rcol()

			let a1 = p.random(p.TWO_PI)
			let amp = p.random(0.012) * 0.6
			const beamAngle = a1
			const beamAmp = amp
			const beamFade = fade(rcol(), 255, 0)

			a1 = p.random(p.TWO_PI)
			amp = p.random(0.012) * 4

			const glowColor = rcol()
			const glowFade = fade(glowColor, p.random(28) * p.random(1), 0)
			const shade1Fade = fade("#000000", p.random(50, 100) * p.random(1), 0)
			const shade2Fade = fade("#000000", p.random(30, 40) * p.random(1), 0)

			const div = p.floor(p.random(8, 20))
			const petals = rcol()
			const inv = p.random(1) < 0.5
			const ring = rcol()
			const dd = s * p.random(0.02, 0.12)
			const ss = s * p.random(0.02, 0.03)
			const d1 = dd * p.random(0.6, 0.9) * 0.8
			const d2 = dd * p.random(0.6, 0.9) * 0.8
			const smile = p.random(1) < 0.4

			faces.push({
				x,
				y,
				s,
				da,
				sectors,
				lastFill,
				lastStart: (ddd - 1) * da,
				lastFade,
				body,
				beamAngle,
				beamAmp,
				beamFade,
				glowFade,
				shade1Fade,
				shade2Fade,
				div,
				petals,
				ring,
				inv,
				dd,
				ss,
				d1,
				d2,
				smile,
				haloPhase: 0,
				haloSwing: 0,
				beamPhase: 0,
				beamSwing: 0,
				petalTurn: 0,
			})
		}

		over.push()
		over.clear()
		fitted(over)
		over.rectMode(p.CENTER)
		over.noStroke()
		for (let i = 0; i < 100; i++) {
			let x = p.random(W + des)
			let y = p.random(H + des)
			x -= x % (des * 0.5)
			y -= y % (des * 0.5)
			const s = p.random(4)
			const cc = p.floor(p.random(100) * p.random(1))
			for (let j = 0; j < cc; j++) {
				over.fill(rcol())
				over.rect(x + j * s * 0.25, y, s, s)
			}
		}
		over.pop()

		// Motion only, after every random call of the still
		for (const f of faces) {
			f.haloPhase = p.random(p.TWO_PI)
			f.haloSwing = f.da * p.random(0.8, 1.6) * (p.random(1) < 0.5 ? -1 : 1)
			f.beamPhase = p.random(p.TWO_PI)
			f.beamSwing = p.random(0.15, 0.35) * (p.random(1) < 0.5 ? -1 : 1)
			f.petalTurn = (p.PI / f.div) * (p.random(1) < 0.5 ? -1 : 1)
		}
		ready = true
	}

	const swing = (loop: number, phase: number, reach: number): number =>
		(Math.sin(loop + phase) - Math.sin(phase)) * reach

	// Annular sector between diameters s1 and s2, fading from alp1 inside to alp2 outside;
	// several start angles of the same span share one gradient
	const arcs = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		s1: number,
		s2: number,
		starts: number[],
		span: number,
		[inner, outer]: Fade,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r2 <= 0) return
		const grad = ctx.createRadialGradient(x, y, r1, x, y, r2)
		grad.addColorStop(0, inner)
		grad.addColorStop(1, outer)
		ctx.fillStyle = grad
		ctx.beginPath()
		for (const a of starts) {
			ctx.moveTo(x + r2 * Math.cos(a), y + r2 * Math.sin(a))
			ctx.arc(x, y, r2, a, a + span)
			ctx.arc(x, y, r1, a + span, a, true)
			ctx.closePath()
		}
		ctx.fill()
	}

	const drawFace = (
		ctx: CanvasRenderingContext2D,
		f: Face,
		loop: number,
	): void => {
		const { x, y, s, dd, inv } = f
		const halo = swing(loop, f.haloPhase, f.haloSwing)
		for (const { fade, starts } of f.sectors.values()) {
			arcs(
				ctx,
				x,
				y,
				s,
				s * 2,
				starts.map((a) => a + halo),
				f.da * 0.8,
				fade,
			)
		}
		p.fill(f.lastFill)
		arcs(ctx, x, y, s, s * 2, [f.lastStart + halo], f.da * 0.8, f.lastFade)

		p.noStroke()
		p.fill(f.body)
		p.ellipse(x, y, s, s)

		const beam = f.beamAngle + swing(loop, f.beamPhase, f.beamSwing)
		arcs(ctx, x, y, s, s * 12, [beam - f.beamAmp * 0.5], f.beamAmp, f.beamFade)
		arcs(ctx, x, y, s, s * 8, [0], p.TWO_PI, f.glowFade)
		arcs(ctx, x, y, s * 0.4, s, [0], p.TWO_PI, f.shade1Fade)
		arcs(ctx, x, y, s * 0.4, s * 0.6, [0], p.TWO_PI, f.shade2Fade)

		p.fill(f.petals)
		const turn = (loop / p.TWO_PI) * f.petalTurn
		for (let j = 0; j < f.div; j++) {
			p.push()
			p.translate(x, y)
			p.rotate((j * p.PI) / f.div + turn)
			p.ellipse(0, 0, s * 0.5, s * 0.09)
			p.pop()
		}

		p.fill(f.ring)
		p.ellipse(x, y, s * 0.4, s * 0.4)
		p.fill(inv ? 255 : 0)
		p.ellipse(x, y, s * 0.32, s * 0.32)

		p.fill(inv ? 0 : 255)
		p.ellipse(x - dd, y - dd * 0.2, f.ss, f.ss)
		p.ellipse(x + dd, y - dd * 0.2, f.ss, f.ss)

		p.noFill()
		p.stroke(inv ? 0 : 255)
		p.strokeWeight(s * 0.006)
		if (f.smile) {
			p.arc(x, y + dd * 0.1, f.d1, f.d2, 0, p.PI)
		} else {
			p.arc(x, y + dd * 0.1 + f.d2 * 0.5, f.d1, f.d2, p.PI, p.TWO_PI)
		}

		p.noStroke()
		p.fill(0, 20)
		p.ellipse(x, y + s * 0.3, s * 0.3, s * 0.05)

		p.stroke(inv ? 255 : 0)
		p.line(x - dd * 0.8, y + s * 0.1, x - dd * 0.8, y + s * 0.3)
		p.line(x + dd * 0.8, y + s * 0.1, x + dd * 0.8, y + s * 0.3)
	}

	p.draw = (): void => {
		if (!ready || !under || !over) return
		const loop = loopPhase(p)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		p.image(under, 0, 0)
		p.push()
		p.translate((p.width - 960 * k) / 2, (p.height - 960 * k) / 2)
		p.scale(k)
		p.rectMode(p.CENTER)
		p.noStroke()
		for (const f of faces) drawFace(ctx, f, loop)
		p.strokeWeight(1)
		p.pop()
		p.image(over, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "popo/popo_motion",
	})
}

new p5(sketch)
