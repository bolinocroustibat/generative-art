import p5 from "p5"
import {
	getCanvasDimensions,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of floripanos: the same dandelion of red needles on a half sphere. The sphere
// swings slowly about its three axes, each by its own amount and direction, so its needles show
// their depth as it tips away from the viewer and back. At time 0 it is the still's picture; it
// loops.

// Largest swing about each axis, in radians
const SWING = 0.5

const sketch = (p: p5) => {
	let seed: number
	// Drawn in a 960 x 960 space
	let unit = 1
	// Rotation around X, Y and Z
	let offsets: number[] = []
	// Swing of each axis, from -1 to 1
	let speeds: number[] = []
	let lines: p5.Geometry | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		generate()
	}

	p.draw = (): void => {
		if (!lines) return
		const phase = loopPhase(p)
		p.background(5)
		p.push()
		p.translate(0, 0, -100 * unit)
		p.rotateX(offsets[0])
		p.rotateY(offsets[1])
		p.rotateZ(offsets[2])
		// Around Y it peaks at 4 s; around X and Z it swings out and back
		p.rotateY(((1 - Math.cos(phase)) / 2) * SWING * speeds[1])
		p.rotateX(Math.sin(phase) * SWING * 0.6 * speeds[0])
		p.rotateZ(Math.sin(phase) * SWING * 0.6 * speeds[2])
		p.stroke(255, 0, 0, 60)
		p.strokeWeight(1)
		p.noFill()
		p.model(lines)
		p.pop()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / 960

		offsets = []
		speeds = []
		for (let i = 0; i < 3; i++) {
			offsets.push(p.random(-0.1, 0.1))
			speeds.push(p.random(-1, 1))
		}
		// Never a swing about Y too small to see
		if (Math.abs(speeds[1]) < 0.6) speeds[1] = speeds[1] < 0 ? -0.6 : 0.6

		// Points on a half sphere, at least 2 px apart
		const points: [number, number, number][] = []
		const r = 960 * unit * p.random(0.5, 0.7) * 0.4
		const minDist = 2 * unit
		const minDist2 = minDist * minDist
		for (let i = 0; i < 8000; i++) {
			const a1 = p.random(p.PI)
			const a2 = p.random(p.PI)
			const xx = Math.cos(a1) * Math.cos(a2) * r
			const yy = Math.cos(a1) * Math.sin(a2) * r
			const zz = Math.sin(a1) * r
			let add = true
			for (const o of points) {
				const dx = xx - o[0]
				const dy = yy - o[1]
				const dz = zz - o[2]
				if (dx * dx + dy * dy + dz * dz < minDist2) {
					add = false
					break
				}
			}
			if (add) {
				points.push([xx, yy, zz])
				p.random(10, 28)
			}
		}

		// One needle per point, pointing away from the Z axis
		if (lines) p.freeGeometry(lines)
		const length = 100 * unit
		lines = p.buildGeometry(() => {
			p.stroke(255, 0, 0, 60)
			p.strokeWeight(1)
			p.noFill()
			p.beginShape(p.LINES)
			for (const [x, y, z] of points) {
				const heading = Math.atan2(y, x)
				p.vertex(x, y, z)
				p.vertex(
					x + Math.cos(heading) * length,
					y + Math.sin(heading) * length,
					z,
				)
			}
			p.endShape()
		})
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "floripanos_motion",
	})
}

new p5(sketch)
