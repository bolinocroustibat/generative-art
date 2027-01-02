import p5 from "p5"
import {
	type Orbit,
	orbitOffset,
	randomOrbit,
} from "../../helpers/glowDrift.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of diez: the same discs snapped to a grid, each wrapped in soft halos that fade
// outward. Every disc drifts with its halos on a small circle of its own, with its own start and
// direction, one turn per loop. Each disc and its halos are built once as a geometry, then moved.
// At time 0 it is the still's picture; it loops.
// Drawn in a 960 x 960 space, scaled and centered on the canvas.

type Disc = { x: number; y: number; model: p5.Geometry }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[]
	let background: p5.Color
	let discs: Disc[] = []
	let orbits: Orbit[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = getRandomColor(p, colors)
		p.noStroke()

		for (const disc of discs) p.freeGeometry(disc.model)
		discs = []
		for (let i = 0; i < 10; i++) {
			let x = p.random(960)
			let y = p.random(960)
			x = p.lerp(x, 480, p.random(0.5))
			y = p.lerp(y, 480, p.random(0.5))
			x -= x % 60
			y -= y % 60
			let s =
				960 * p.random(1.8 - i * 0.018) * p.random(0.5, 1) * p.random(0.6, 1)
			s -= s % 50
			if (s < 20) s = 20
			// Built about the disc's center, then placed at (x, y) when drawn
			const model = p.buildGeometry(() => {
				p.fill(getRandomColor(p, colors))
				p.ellipse(0, 0, s, s, 96)
				halo(s, s * 2, getRandomColor(p, colors))
				halo(s, s * 4, getRandomColor(p, colors))
				halo(s, s * 3, getRandomColor(p, colors))
			})
			discs.push({ x, y, model })
		}

		// Motion only, after the still's random calls
		orbits = discs.map(() => randomOrbit(p, 12, 36))
	}

	p.draw = (): void => {
		if (discs.length === 0) return
		const phase = loopPhase(p)
		p.background(background)
		p.noStroke()
		const k = p.min(p.width, p.height) / 960
		p.push()
		p.translate(-480 * k, -480 * k)
		p.scale(k)
		for (let i = 0; i < discs.length; i++) {
			const disc = discs[i]
			const [dx, dy] = orbitOffset(orbits[i], phase)
			p.push()
			p.translate(disc.x + dx, disc.y + dy)
			p.model(disc.model)
			p.pop()
		}
		p.pop()
	}

	// A ring about the origin from diameter s1 to s2 that fades from a random alpha to transparent.
	const halo = (s1: number, s2: number, col: p5.Color): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const res = p.floor(p.TWO_PI * p.max(r1, r2) * p.PI * 0.1)
		const inner = p.color(
			p.red(col),
			p.green(col),
			p.blue(col),
			190 * p.random(1),
		)
		const outer = p.color(p.red(col), p.green(col), p.blue(col), 0)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < res; i++) {
			const a1 = (p.TWO_PI * i) / res
			const a2 = (p.TWO_PI * (i + 1)) / res
			const pts: [number, number, p5.Color][] = [
				[a1, r1, inner],
				[a2, r1, inner],
				[a2, r2, outer],
				[a1, r1, inner],
				[a2, r2, outer],
				[a1, r2, outer],
			]
			for (const [a, r, c] of pts) {
				p.fill(c)
				p.vertex(p.cos(a) * r, p.sin(a) * r)
			}
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "diez_motion",
	})
}

new p5(sketch)
