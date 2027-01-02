import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of conitos: the same cones, each built once into a model, sway in place: the
// noise angles that tilt them swing slowly back and forth, each cone at its own pace and phase.
// At time 0 it is the still's picture; it loops.

// Largest swing of each tilt angle, in radians (the sway spans twice this)
const SWING = 0.25

type Cone = {
	x: number
	y: number
	z: number
	angles: [number, number, number]
	// Swing of each angle and its phase, drawn for the motion only
	swings: [number, number, number]
	offsets: [number, number, number]
	model: p5.Geometry
}

// Segment count of a cone grows with its radius, up to this cap
const MAX_RESOLUTION = 720

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let back = ""
	let fov = 1
	let cones: Cone[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// rcol() redrawn while it hits an excluded color, as long as another color is left
	const rcolExcept = (excluded: string[]): string => {
		let c = rcol()
		if (colors.every((color) => excluded.includes(color))) return c
		while (excluded.includes(c)) c = rcol()
		return c
	}

	const build = (): void => {
		for (const cone of cones) p.freeGeometry(cone.model)
		cones = []
		p.randomSeed(seed)
		p.noiseSeed(seed)
		back = rcol()
		fov = p.PI / p.random(2.6, 3.6)

		// Drawn in a square space: sizes follow the height, which drives the camera
		const size = p.height
		const s = size * 2
		p.noStroke()
		const des = p.random(10000)
		const det = p.random(0.01) * (3250 / size)
		const det2 = p.random(0.005) * p.random(0.3, 1) * (3250 / size)
		const des1 = p.random(10000000)
		const des2 = p.random(10000000)
		const des3 = p.random(10000000)
		const cc = p.floor(p.random(20, 200))
		let pwr = p.random(1, 2)
		if (p.random(1) < 0.5) pwr = p.random(0.5, 1)
		for (let i = 0; i < cc; i++) {
			const xx = p.random(-s, s)
			const yy = p.random(-s, s)
			const zz = p.random(-s * 1.2, 0)
			let noi = p.noise(des + xx * det, des + yy * det, des + zz * det)
			if (noi < 0.4) continue
			noi = p.pow(p.map(noi, 0.4, 1, 0, 1), pwr)
			const angles: [number, number, number] = [
				p.noise(des1 + xx * det2, des1 + yy * det2, des1 + zz * det2) *
					p.TAU *
					2,
				p.noise(des2 + xx * det2, des2 + yy * det2, des2 + zz * det2) *
					p.TAU *
					2,
				p.noise(des3 + xx * det2, des3 + yy * det2, des3 + zz * det2) *
					p.TAU *
					2,
			]
			const ss = size * 1.2 * noi * p.random(0.8, 1)
			const hh = ss * 1.2
			const model = p.buildGeometry(() => cono(ss, hh))
			cones.push({
				x: xx,
				y: yy,
				z: zz,
				angles,
				swings: [0, 0, 0],
				offsets: [0, 0, 0],
				model,
			})
		}

		// Motion only, after every draw of the still
		for (const cone of cones) {
			cone.swings = [
				SWING * p.random(-1, 1),
				SWING * p.random(-1, 1),
				SWING * p.random(-1, 1),
			]
			cone.offsets = [p.random(p.TAU), p.random(p.TAU), p.random(p.TAU)]
		}
	}

	// A swing that starts at 0 at time 0 and loops
	const sway = (phase: number, offset: number): number =>
		Math.sin(phase + offset) - Math.sin(offset)

	p.draw = (): void => {
		const phase = loopPhase(p)
		p.background(back)
		const cameraZ = p.height / 2.0 / p.tan(fov / 2.0)
		p.perspective(fov, p.width / p.height, cameraZ / 10.0, cameraZ * 10.0)
		p.noStroke()
		for (const cone of cones) {
			p.push()
			p.translate(cone.x, cone.y, cone.z)
			p.rotateX(cone.angles[0] + cone.swings[0] * sway(phase, cone.offsets[0]))
			p.rotateY(cone.angles[1] + cone.swings[1] * sway(phase, cone.offsets[1]))
			p.rotateZ(cone.angles[2] + cone.swings[2] * sway(phase, cone.offsets[2]))
			p.model(cone.model)
			p.pop()
		}
	}

	const cono = (s: number, h: number): void => {
		p.noStroke()
		const r = s * 0.5
		const mh = h * 0.5
		const res = p.floor(p.constrain(r * p.PI * 2, 4, MAX_RESOLUTION))
		const da = p.TAU / res
		const c1 = rcolExcept([back])
		const c2 = rcolExcept([c1, back])

		p.fill(c1)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < res; i++) {
			const a = da * i
			p.vertex(p.cos(a) * r, p.sin(a) * r, -mh)
			p.vertex(p.cos(a + da) * r, p.sin(a + da) * r, -mh)
			p.vertex(0, 0, mh)
		}
		p.endShape()

		p.fill(c2)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < res; i++) {
			const a = da * i
			p.vertex(p.cos(a) * r, p.sin(a) * r, -mh)
			p.vertex(p.cos(a + da) * r, p.sin(a + da) * r, -mh)
			p.vertex(0, 0, -mh)
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "conitos_motion",
	})
}

new p5(sketch)
