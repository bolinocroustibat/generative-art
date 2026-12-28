import p5 from "p5"
import {
	getCanvasDimensions,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// How far the stack swings around its axis, and how far it tilts, in radians. The walls all open
// to one side of the axis, so a full turn would show the empty side for half the loop.
const SWING = 0.8
const TILT = 0.1

// Moving version of escaleritas: the same stack of striped V-shaped walls sways around the axis it
// is stacked along while tilting, so the view traces an ellipse around its starting point. Black
// and white only. At time 0 it is the still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let geometry: p5.Geometry | undefined
	let fov = 1
	let tiltX = 0
	let tiltY = 0
	let direction = 1

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		if (geometry) p.freeGeometry(geometry)
		geometry = undefined

		// The field of view is picked before seeding, as in the still
		fov = p.PI / p.random(1.0, 1.3)
		// Drawn for a picture 960 px tall
		const unit = p.height / 960

		p.randomSeed(seed)
		p.noiseSeed(seed)

		tiltX = p.HALF_PI * p.random(-1, 1)
		tiltY = p.HALF_PI * p.random(-1, 1)

		geometry = p.buildGeometry(() => {
			p.noStroke()
			for (let i = 0; i < 300; i++) {
				p.push()
				p.translate(0, 0, p.random(-p.width * 6, p.width * 6))
				v(
					p.random(10000) * unit,
					p.random(4, 220) * p.random(1) * unit,
					p.floor(p.random(2, 1000)),
				)
				p.pop()
			}
		})

		// Motion only, after every draw of the still
		direction = p.random(1) < 0.5 ? -1 : 1
	}

	// Two striped walls opening from the origin like a V, h tall, in sub steps
	const v = (s: number, h: number, sub: number): void => {
		const ang = p.PI * 1.5
		const amp = p.random(p.HALF_PI * 0.2, p.HALF_PI)
		const mh = h * 0.5

		const x1 = p.cos(ang + amp) * s
		const y1 = p.sin(ang + amp) * s
		const x2 = p.cos(ang - amp) * s
		const y2 = p.sin(ang - amp) * s

		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < sub; i++) {
			const m1 = i / sub
			const m2 = (i + 1) / sub
			p.fill(i % 2 === 0 ? 255 : 0)
			quad(x1 * m1, y1 * m1, x1 * m2, y1 * m2, mh)
			p.fill(i % 2 === 1 ? 255 : 0)
			quad(x2 * m1, y2 * m1, x2 * m2, y2 * m2, mh)
		}
		p.endShape()
	}

	// Vertical quad from (ax, ay) to (bx, by), between z = -mh and z = +mh
	const quad = (
		ax: number,
		ay: number,
		bx: number,
		by: number,
		mh: number,
	): void => {
		p.vertex(ax, ay, mh)
		p.vertex(ax, ay, -mh)
		p.vertex(bx, by, -mh)
		p.vertex(ax, ay, mh)
		p.vertex(bx, by, -mh)
		p.vertex(bx, by, mh)
	}

	p.draw = (): void => {
		if (!geometry) return
		const loop = loopPhase(p)

		p.background(0)
		p.resetMatrix()
		const cameraZ = p.height / 2.0 / p.tan(fov / 2.0)
		p.perspective(fov, p.width / p.height, cameraZ / 100.0, cameraZ * 1000.0)

		p.push()
		p.translate(0, 0, 400 * (p.height / 960))
		p.rotateX(-p.HALF_PI)
		p.rotateX(tiltX + TILT * (Math.cos(loop) - 1))
		p.rotateY(tiltY)
		p.rotateZ(direction * SWING * Math.sin(loop))
		p.noStroke()
		p.model(geometry)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "escaleritas/escaleritas_motion",
	})
}

new p5(sketch)
