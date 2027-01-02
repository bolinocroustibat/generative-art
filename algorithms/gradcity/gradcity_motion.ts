import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of gradcity: the same forty translucent fans. Each fan swings slowly back and
// forth around its centre, a few tenths of a radian, alternate fans in opposite directions and
// each at its own phase, so the overlapping slices slide across each other. Each fan is built
// once as a model. At time 0 it is the still's picture; it loops.

type Angle = { a1: number; a2: number }
type Fan = {
	x: number
	y: number
	swing: number
	offset: number
	model: p5.Geometry
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let fans: Fan[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	// Random color first, then its alpha
	const tone = (alpha: () => number): p5.Color => {
		const c = p.color(getRandomColor(p, colors))
		c.setAlpha(alpha())
		return c
	}

	// Spends the random calls in the still's order and builds one model per fan
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		for (const f of fans) p.freeGeometry(f.model)
		fans = []

		for (let j = 0; j < 40; j++) {
			const start = p.random(p.TAU)
			const angles: Angle[] = [{ a1: start, a2: start + p.TAU }]

			const sub = p.int(p.random(8, 40))
			for (let i = 0; i < sub; i++) {
				const ind = p.int(p.random(angles.length))
				const a = angles[ind]
				const ma = p.lerp(a.a1, a.a2, p.random(0.4, 0.6))
				angles.push({ a1: a.a1, a2: ma })
				angles.push({ a1: ma, a2: a.a2 })
				angles.splice(ind, 1)
			}

			const cx = p.width * p.random(0.0, 1.0)
			const cy = p.height * p.random(0.0, 1.0)
			const amp = p.max(p.width, p.height) * 0.4
			const model = p.buildGeometry(() => {
				p.noStroke()
				for (const a of angles) {
					p.beginShape()
					p.fill(tone(() => p.random(255)))
					p.vertex(p.cos(a.a1) * amp, p.sin(a.a1) * amp)
					p.vertex(p.cos(a.a2) * amp, p.sin(a.a2) * amp)
					p.fill(tone(() => 0))
					p.vertex(0, 0)
					p.endShape()
				}
			})
			fans.push({ x: cx, y: cy, swing: 0, offset: 0, model })
		}

		// Motion only, after all of the still's random calls
		fans.forEach((f, n) => {
			f.swing = p.random(0.12, 0.28) * (n % 2 === 0 ? 1 : -1)
			f.offset = p.random(p.TAU)
		})
	}

	p.draw = (): void => {
		const phase = loopPhase(p)
		p.background("#d1ccc2")
		p.noStroke()
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		for (const f of fans) {
			p.push()
			p.translate(f.x, f.y)
			p.rotate((Math.sin(phase + f.offset) - Math.sin(f.offset)) * f.swing)
			p.model(f.model)
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "gradcity/gradcity_motion",
	})
}

new p5(sketch)
