import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// linesBox: line particles walk a 3D lattice one 40 px step at a time, leaving faint trails, while
// the camera drifts and jumps to a new angle every 40 frames. The original's post shader pass is
// commented out (//filter(post)), so the port draws without it.

// The Processing sketch was 1280 x 720
const REF_HEIGHT = 720
const STEP = 40

type Vec3 = { x: number; y: number; z: number }

type LineParticle = {
	points: Vec3[]
	vel: number
	ant: Vec3
	pos: Vec3
	npos: Vec3
}

const sketch = (p: p5) => {
	let lps: LineParticle[] = []
	let unit = 1
	const cam = {
		pos: { x: 0, y: 0, z: 0 },
		rot: { x: 0, y: 0, z: 0 },
		vpos: { x: 0, y: 0, z: 0 },
		vrot: { x: 0, y: 0, z: 0 },
	}

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		// Processing draws 3D strokes at a constant width
		p.linePerspective(false)
		unit = p.height / REF_HEIGHT
		randomPosition()
		generate()
	}

	const randomPosition = (): void => {
		const vp = 0.1
		const vr = 0.001
		cam.pos = { x: 0, y: 0, z: 0 }
		cam.rot = { x: p.random(1), y: p.random(1), z: p.random(1) }
		cam.vrot = {
			x: p.random(-vr, vr),
			y: p.random(-vr, vr),
			z: p.random(-vr, vr),
		}
		cam.vpos = {
			x: p.random(-vp, vp),
			y: p.random(-vp, vp),
			z: p.random(-vp, vp),
		}
	}

	const newPos = (npos: Vec3): void => {
		if (p.random(1) < 0.3333333333) {
			npos.x += p.random(1) < 0.5 ? STEP : -STEP
		} else if (p.random(1) < 0.5) {
			npos.y += p.random(1) < 0.5 ? STEP : -STEP
		} else {
			npos.z += p.random(1) < 0.5 ? STEP : -STEP
		}
	}

	const makeParticle = (): LineParticle => {
		const npos = { x: 0, y: 0, z: 0 }
		newPos(npos)
		return {
			points: [{ x: 0, y: 0, z: 0 }],
			vel: p.random(0.001, 0.5) * p.random(1),
			ant: { x: 0, y: 0, z: 0 },
			pos: { x: 0, y: 0, z: 0 },
			npos,
		}
	}

	const generate = (): void => {
		lps = Array.from({ length: 120 }, makeParticle)
	}

	const updateParticle = (lp: LineParticle): void => {
		lp.ant = { ...lp.pos }
		lp.pos.x += (lp.npos.x - lp.pos.x) * lp.vel
		lp.pos.y += (lp.npos.y - lp.pos.y) * lp.vel
		lp.pos.z += (lp.npos.z - lp.pos.z) * lp.vel
		const d = p.dist(
			lp.pos.x,
			lp.pos.y,
			lp.pos.z,
			lp.npos.x,
			lp.npos.y,
			lp.npos.z,
		)
		if (d < 0.001) {
			lp.points.push({ ...lp.npos })
			lp.ant = { ...lp.npos }
			lp.pos = { ...lp.npos }
			newPos(lp.npos)
		}
	}

	const vertex = (v: Vec3): void => {
		p.vertex(v.x, v.y, v.z)
	}

	p.draw = (): void => {
		if (p.frameCount % 40 === 0) randomPosition()
		if (p.frameCount % (20 * 60) === 0) generate()
		p.background(18)
		p.push()
		p.scale(unit)
		cam.pos.x += cam.vpos.x
		cam.pos.y += cam.vpos.y
		cam.pos.z += cam.vpos.z
		cam.rot.x += cam.vrot.x
		cam.rot.y += cam.vrot.y
		cam.rot.z += cam.vrot.z
		p.translate(cam.pos.x, cam.pos.y, cam.pos.z)
		p.rotateX(cam.rot.x)
		p.rotateY(cam.rot.y)
		p.rotateZ(cam.rot.z)

		for (const lp of lps) updateParticle(lp)

		// Trails, faint, all in one shape
		p.noFill()
		p.strokeWeight(1)
		p.stroke(255, 20)
		p.beginShape(p.LINES)
		for (const lp of lps) {
			for (let i = 1; i < lp.points.length; i++) {
				vertex(lp.points[i - 1])
				vertex(lp.points[i])
			}
			vertex(lp.points[lp.points.length - 1])
			vertex(lp.pos)
		}
		p.endShape()

		// The step of this frame, bright
		p.stroke(255)
		p.beginShape(p.LINES)
		for (const lp of lps) {
			vertex(lp.ant)
			vertex(lp.pos)
		}
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: generate,
		algorithmName: "linesbox",
	})
}

new p5(sketch)
