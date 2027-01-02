import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of traera: the same additive circles, each with a small circle at its center.
// Every pair pulses in size and brightness on a phase of its own. At time 0 it is the still's
// picture; it loops.

// Share of its size by which a circle pulses
const PULSE = 0.08
// Share of its alpha by which a circle brightens and dims
const GLOW = 0.2

type Circle = {
	x: number
	y: number
	s: number
	r: number
	g: number
	b: number
	alpha1: number
	alpha2: number
	offset: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let circles: Circle[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(99999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		circles = []

		// Drawn in a space where the short side of the canvas is 960 units
		const unit = p.min(p.width, p.height) / 960
		const w = p.width / unit
		const h = p.height / unit

		const count = p.floor((60 * w * h) / 960 ** 2)
		for (let i = 0; i < count; i++) {
			let x = w * p.random(1)
			let y = h * p.random(1)
			p.random(5)
			x -= x % 20
			y -= y % 20
			const s = 2 ** p.floor(p.random(7)) * 10
			const col = p.color(colors[p.floor(p.random(colors.length))])
			let a1 = 90
			let a2 = 10
			if (p.random(1) < 0.5) [a1, a2] = [a2, a1]
			const alpha1 = p.random(a2, a1)
			const alpha2 = p.random(a2, a1)
			circles.push({
				x,
				y,
				s,
				r: p.red(col),
				g: p.green(col),
				b: p.blue(col),
				alpha1,
				alpha2,
				offset: 0,
			})
		}
		// Drawn after the still's random values
		for (const circle of circles) circle.offset = p.random(Math.PI * 2)
	}

	p.draw = (): void => {
		const phase = loopPhase(p)
		p.resetMatrix()
		p.blendMode(p.BLEND)
		p.background(0)
		p.blendMode(p.ADD)
		p.noStroke()
		const unit = p.min(p.width, p.height) / 960
		p.scale(unit)

		for (const c of circles) {
			// Zero at time 0, back to zero after a whole loop
			const wave = Math.sin(phase + c.offset) - Math.sin(c.offset)
			const size = c.s * (1 + PULSE * wave)
			const glow = Math.max(0, 1 + GLOW * wave)
			p.fill(c.r, c.g, c.b, c.alpha1 * glow)
			p.circle(c.x, c.y, size)
			p.fill(c.r, c.g, c.b, c.alpha2 * glow)
			p.circle(c.x, c.y, size * 0.1)
		}
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(99999))
			build()
		},
		algorithmName: "traera_motion",
	})
}

new p5(sketch)
