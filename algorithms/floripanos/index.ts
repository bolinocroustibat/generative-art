import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	// The Processing sketch was 960 x 960
	let unit = 1
	// Rotation around X, Y and Z
	let offsets: number[] = []
	let lines: p5.Geometry | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	// The original spun the half sphere over time; the port draws it at time 0
	const paint = (): void => {
		if (!lines) return
		p.background(5)
		p.push()
		p.translate(0, 0, -100 * unit)
		p.rotateX(offsets[0])
		p.rotateY(offsets[1])
		p.rotateZ(offsets[2])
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
		for (let i = 0; i < 3; i++) {
			offsets.push(p.random(-0.1, 0.1))
			// Rotation speed of the original animation
			p.random(-1, 1)
		}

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
		paint()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "floripanos",
	})
}

new p5(sketch)
