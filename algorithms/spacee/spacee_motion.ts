import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960

type Planet = {
	x: number
	y: number
	s: number
	fill: p5.Color
	core: string
	// Motion: an orbit around the still's position, and a breathing of the outer ring
	orbit: number
	orbitPhase: number
	turn: number
	breath: number
	breathPhase: number
}

// Moving version of spacee: the same translucent planets drift slowly on wide orbits around their
// places, some one way and some the other, while their thin outer rings breathe in and out. Every
// term is zero at time 0, so it starts on the still's picture, and it loops over 8 s.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let planets: Planet[] = []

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

	// Spends the random calls in the still's order
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		planets = []
		for (let i = 0; i < 14; i++) {
			const x = p.random(SPACE)
			const y = p.random(SPACE)
			const s = SPACE * p.random(0.1, 0.4)
			const fill = p.color(rcol())
			fill.setAlpha(p.random(255))
			const core = rcol()
			planets.push({
				x,
				y,
				s,
				fill,
				core,
				orbit: 0,
				orbitPhase: 0,
				turn: 1,
				breath: 0,
				breathPhase: 0,
			})
		}

		// Motion-only values, drawn after all of the still's
		for (const planet of planets) {
			planet.orbit = p.random(15, 45)
			planet.orbitPhase = p.random(p.TWO_PI)
			planet.turn = p.random(1) < 0.5 ? -1 : 1
			planet.breath = p.random(0.04, 0.1)
			planet.breathPhase = p.random(p.TWO_PI)
		}
	}

	p.draw = (): void => {
		if (planets.length === 0) return
		const loop = loopPhase(p)

		p.background(250)
		const s0 = p.min(p.width, p.height) / SPACE
		p.push()
		p.translate((p.width - SPACE * s0) / 2, (p.height - SPACE * s0) / 2)
		p.scale(s0)
		for (const planet of planets) {
			const a = loop * planet.turn + planet.orbitPhase
			const x =
				planet.x + (Math.cos(a) - Math.cos(planet.orbitPhase)) * planet.orbit
			const y =
				planet.y + (Math.sin(a) - Math.sin(planet.orbitPhase)) * planet.orbit
			const s = planet.s
			const ring =
				s *
				2 *
				(1 +
					(Math.sin(loop + planet.breathPhase) - Math.sin(planet.breathPhase)) *
						planet.breath)

			p.stroke(0)
			p.fill(planet.fill)
			p.ellipse(x, y, s, s)

			p.noStroke()
			p.fill(0)
			p.ellipse(x, y, s * 0.1, s * 0.1)
			p.fill(planet.core)
			p.ellipse(x, y, s * 0.02, s * 0.02)

			p.stroke(250)
			p.noFill()
			p.ellipse(x, y, ring, ring)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "spacee/spacee_motion",
	})
}

new p5(sketch)
