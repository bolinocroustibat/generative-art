import p5 from "p5"
import {
	fillGradientRing,
	type Orbit,
	orbitOffset,
	randomOrbit,
} from "../../helpers/glowDrift.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of humo: the same glowing bubbles on black, each a disc with two soft halos and
// a white dot. Every bubble drifts, halos included, on a small circle of its own, with its own
// start and direction, one turn per loop. At time 0 it is the still's picture; it loops.

type Bubble = {
	x: number
	y: number
	s: number
	fill: string
	wide: [string, string]
	near: [string, string]
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let bubbles: Bubble[] = []
	let orbits: Orbit[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const rgba = (hex: string, alpha: number): string => {
		const c = p.color(hex)
		return `rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in a 960 x 960 space, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const w = p.width / unit
		const h = p.height / unit
		bubbles = []
		for (let i = 0; i < 100; i++) {
			let x = p.random(w)
			let y = p.random(h)
			const s = 2 ** p.floor(p.random(6)) * 10
			x -= x % 10
			y -= y % 10
			const fill = rcol()
			const wide = rcol()
			const near = rcol()
			bubbles.push({
				x,
				y,
				s,
				fill,
				wide: [rgba(wide, 80), rgba(wide, 0)],
				near: [rgba(near, 80), rgba(near, 0)],
			})
		}

		// Motion only, after the still's random calls
		orbits = bubbles.map(() => randomOrbit(p, 12, 36))
	}

	p.draw = (): void => {
		if (bubbles.length === 0) return
		const phase = loopPhase(p)
		const unit = p.min(p.width, p.height) / 960
		p.background(0)
		p.push()
		p.scale(unit)
		p.noStroke()
		for (let i = 0; i < bubbles.length; i++) {
			const b = bubbles[i]
			const [dx, dy] = orbitOffset(orbits[i], phase)
			const x = b.x + dx
			const y = b.y + dy
			const r = b.s * 0.5
			p.fill(b.fill)
			p.ellipse(x, y, b.s, b.s)
			fillGradientRing(ctx, x, y, r, r * 6, b.wide[0], b.wide[1])
			fillGradientRing(ctx, x, y, r, r * 3, b.near[0], b.near[1])
			p.fill(250)
			p.ellipse(x, y, b.s * 0.1, b.s * 0.1)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "humo_motion",
	})
}

new p5(sketch)
