import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas
const REF = 960
// Positions of a four-color palette along the ramp; other palettes are spread evenly
const FOUR_STOPS = [0.0, 0.2, 0.6, 0.85]

const stopPositions = (count: number): number[] =>
	count === FOUR_STOPS.length
		? FOUR_STOPS
		: Array.from({ length: count }, (_, i) => (count > 1 ? i / (count - 1) : 0))

type Stop = { col: p5.Color; pos: number }

type Group = {
	red: number
	green: number
	blue: number
	alpha: number
	// One path per arc band, around the centre, filled one by one
	paths: Path2D[]
	turns: number
	pulse: number
}

// Moving version of arcss: the same hundred groups of ring segments spin about the centre,
// each a whole number of turns per loop (smaller rings faster, neighbours opposite ways),
// and each group's opacity breathes on its own phase. At time 0 it is the still's picture;
// it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let ramp: Stop[] = []
	let groups: Group[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		const colors = await getColorPalette()
		const positions = stopPositions(colors.length)
		ramp = colors.map((hex, i) => ({ col: p.color(hex), pos: positions[i] }))
		seed = p.floor(p.random(999999))
		build()
	}

	// Linear interpolation between the stops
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

	// A ring band from angle a1 to a2 between radii r1 and r2, with PI * r2 + 4 vertices
	// for a full turn and fewer for short arcs
	const arcy = (r1: number, r2: number, a1: number, a2: number): Path2D => {
		const tt = a2 - a1
		const cc = p.ceil((p.abs(tt) * r2) / 2) + 4
		const da = tt / cc
		const path = new Path2D()
		for (let i = 0; i < cc; i++) {
			const ang = a1 + da * i
			const x = Math.cos(ang) * r1
			const y = Math.sin(ang) * r1
			if (i === 0) path.moveTo(x, y)
			else path.lineTo(x, y)
		}
		for (let i = 0; i < cc; i++) {
			const ang = a2 - da * i
			path.lineTo(Math.cos(ang) * r2, Math.sin(ang) * r2)
		}
		path.closePath()
		return path
	}

	// The still's random calls, in the same order, stored as groups of paths
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		groups = []
		for (let i = 0; i < 100; i++) {
			const r2 = REF * p.random(0.05, 0.8)
			let r1 = r2 * p.random(1)
			const a1 = p.random(p.TWO_PI)
			const a2 = a1 + p.random(p.TWO_PI)
			const rnd = p.floor(p.random(3))
			let cc = p.floor(p.random(3, 100))
			const amp = p.random(0.2, 0.96)
			const col = rampColor(p.random(1))
			const alpha = p.random(255)
			const paths: Path2D[] = []
			if (rnd === 0) {
				paths.push(arcy(r1, r2, a1, a2))
			} else if (rnd === 1) {
				const da = (a2 - a1) / cc
				r1 = r2 * p.random(0.8, 1)
				for (let j = 0; j < cc; j++) {
					paths.push(arcy(r1, r2, a1 + da * j, a1 + da * (j + amp)))
				}
			} else {
				const prob = p.random(1)
				cc *= p.floor(p.random(1, 8))
				const da = p.TWO_PI / cc
				r1 = r2 * p.random(0.8, 1)
				for (let j = 0; j < cc; j++) {
					if (p.random(1) > prob) {
						paths.push(arcy(r1, r2, a1 + da * j, a1 + da * (j + amp)))
					}
				}
			}
			// Whole turns, since a group has no symmetry: rings inside a third of the
			// space turn twice per loop, the others once
			const turns = (i % 2 === 0 ? 1 : -1) * (r2 < REF * 0.3 ? 2 : 1)
			groups.push({
				red: p.red(col),
				green: p.green(col),
				blue: p.blue(col),
				alpha,
				paths,
				turns,
				pulse: i * 2.39996,
			})
		}
	}

	p.draw = (): void => {
		if (groups.length === 0) return
		const phase = loopPhase(p)
		p.background(0)
		const unit = p.min(p.width, p.height) / REF
		// Canvas paths directly: thousands of vertices a frame are too many for p5's vertex()
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.save()
		ctx.translate(p.width / 2, p.height / 2)
		ctx.scale(unit, unit)
		for (const group of groups) {
			// Opacity swings by up to a third, back to the still's at time 0
			const breath =
				1 + 0.35 * (Math.sin(phase + group.pulse) - Math.sin(group.pulse))
			const alpha = p.constrain(group.alpha * breath, 0, 255) / 255
			ctx.fillStyle = `rgba(${group.red}, ${group.green}, ${group.blue}, ${alpha})`
			ctx.save()
			ctx.rotate(group.turns * phase)
			for (const path of group.paths) ctx.fill(path)
			ctx.restore()
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "arcss/arcss_motion",
	})
}

new p5(sketch)
