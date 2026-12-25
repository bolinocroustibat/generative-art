import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960
const REF = 960
// Positions of a four-color palette along the ramp; other palettes are spread evenly
const FOUR_STOPS = [0.0, 0.2, 0.6, 0.85]

const stopPositions = (count: number): number[] =>
	count === FOUR_STOPS.length
		? FOUR_STOPS
		: Array.from({ length: count }, (_, i) => (count > 1 ? i / (count - 1) : 0))

type Stop = { col: p5.Color; pos: number }

const sketch = (p: p5) => {
	let seed: number
	let ramp: Stop[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		const colors = await getColorPalette()
		const positions = stopPositions(colors.length)
		ramp = colors.map((hex, i) => ({ col: p.color(hex), pos: positions[i] }))
		seed = p.floor(p.random(999999))
		generate()
	}

	// ColorRamp.getColor(): linear interpolation between the stops
	const rampColor = (v: number): p5.Color => {
		const t = p.constrain(v, 0, 1)
		if (ramp.length === 0) return p.color(0)
		if (t <= ramp[0].pos) return ramp[0].col
		for (let i = 1; i < ramp.length; i++) {
			if (t <= ramp[i].pos) {
				const a = ramp[i - 1]
				const b = ramp[i]
				return p.lerpColor(a.col, b.col, p.map(t, a.pos, b.pos, 0, 1))
			}
		}
		return ramp[ramp.length - 1].col
	}

	const arcy = (
		x: number,
		y: number,
		r1: number,
		r2: number,
		a1: number,
		a2: number,
	): void => {
		const tt = a2 - a1
		// The original uses PI * r2 + 4 vertices whatever the span: same spacing for a full turn,
		// fewer vertices for short arcs
		const cc = p.ceil((p.abs(tt) * r2) / 2) + 4
		const da = tt / cc
		p.beginShape()
		for (let i = 0; i < cc; i++) {
			const ang = a1 + da * i
			p.vertex(x + p.cos(ang) * r1, y + p.sin(ang) * r1)
		}
		for (let i = 0; i < cc; i++) {
			const ang = a2 - da * i
			p.vertex(x + p.cos(ang) * r2, y + p.sin(ang) * r2)
		}
		p.endShape()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		const unit = p.min(p.width, p.height) / REF
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.scale(unit)
		for (let i = 0; i < 100; i++) {
			const r2 = REF * p.random(0.05, 0.8)
			let r1 = r2 * p.random(1)
			const a1 = p.random(p.TWO_PI)
			const a2 = a1 + p.random(p.TWO_PI)
			const rnd = p.floor(p.random(3))
			let cc = p.floor(p.random(3, 100))
			const amp = p.random(0.2, 0.96)
			p.noStroke()
			const col = rampColor(p.random(1))
			col.setAlpha(p.random(255))
			p.fill(col)
			if (rnd === 0) {
				arcy(0, 0, r1, r2, a1, a2)
			} else if (rnd === 1) {
				const da = (a2 - a1) / cc
				r1 = r2 * p.random(0.8, 1)
				for (let j = 0; j < cc; j++) {
					arcy(0, 0, r1, r2, a1 + da * j, a1 + da * (j + amp))
				}
			} else {
				const prob = p.random(1)
				cc *= p.floor(p.random(1, 8))
				const da = p.TWO_PI / cc
				r1 = r2 * p.random(0.8, 1)
				for (let j = 0; j < cc; j++) {
					if (p.random(1) > prob) {
						arcy(0, 0, r1, r2, a1 + da * j, a1 + da * (j + amp))
					}
				}
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "arcss",
	})
}

new p5(sketch)
