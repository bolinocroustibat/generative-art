import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

// Moving version of cubegrid: the camera stays inside the same split cube and turns in place
// around a random axis, 120° out and back over the loop. At time 0 it is the still's picture; it
// loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let geometry: p5.Geometry | undefined
	let fov = 1
	let angles: [number, number, number] = [0, 0, 0]
	let offset: [number, number, number] = [0, 0, 0]
	let axis: [number, number, number] = [0, 1, 0]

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
		if (geometry) p.freeGeometry(geometry)
		geometry = undefined
		p.randomSeed(seed)
		p.noiseSeed(seed)

		fov = p.PI / p.random(1.1, 1.3)
		angles = [p.random(p.TWO_PI), p.random(p.TWO_PI), p.random(p.TWO_PI)]

		// Sizes follow the height, which drives the camera
		const size = p.height * p.random(2, 10)
		offset = [
			size * p.random(-0.2, 0.2),
			size * p.random(-0.2, 0.2),
			size * p.random(-0.2, 0.2),
		]
		geometry = p.buildGeometry(() => {
			p.stroke(0)
			p.strokeWeight(1)
			boxes(size)
		})

		// Motion only, after every draw of the still: the axis the camera turns around
		const a = p.random(p.TWO_PI)
		const tilt = p.random(-0.6, 0.6)
		axis = [
			Math.cos(tilt) * Math.cos(a),
			Math.sin(tilt),
			Math.cos(tilt) * Math.sin(a),
		]
	}

	// The six walls of a cube of side s
	const boxes = (s: number): void => {
		const ms = s * 0.5
		p.push()
		p.translate(0, 0, -ms)
		plane(s)
		p.translate(0, 0, s)
		plane(s)
		p.pop()
		p.push()
		p.rotateX(p.HALF_PI)
		p.translate(0, 0, -ms)
		plane(s)
		p.translate(0, 0, s)
		plane(s)
		p.pop()
		p.push()
		p.rotateY(p.HALF_PI)
		p.translate(0, 0, -ms)
		plane(s)
		p.translate(0, 0, s)
		plane(s)
		p.pop()
	}

	// A square split in halves at random, each piece filled with a palette color
	const plane = (s: number): void => {
		const rects: Rect[] = [{ x: 0, y: 0, w: s, h: s }]

		const sub = p.floor(p.random(10, 20000))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			const dw = r.w * 0.25
			const dh = r.h * 0.25
			if (p.random(1) < 0.5) {
				rects.push({ x: r.x - dw, y: r.y, w: mw, h: r.h })
				rects.push({ x: r.x + dw, y: r.y, w: mw, h: r.h })
			} else {
				rects.push({ x: r.x, y: r.y - dh, w: r.w, h: mh })
				rects.push({ x: r.x, y: r.y + dh, w: r.w, h: mh })
			}
			rects.splice(ind, 1)
		}

		p.beginShape(p.QUADS)
		for (const r of rects) {
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			p.fill(getRandomColor(p, colors))
			p.vertex(r.x - mw, r.y - mh)
			p.vertex(r.x + mw, r.y - mh)
			p.vertex(r.x + mw, r.y + mh)
			p.vertex(r.x - mw, r.y + mh)
		}
		p.endShape()
	}

	p.draw = (): void => {
		if (!geometry) return
		const loop = loopPhase(p)

		p.background(0)
		const cameraZ = p.height / 2.0 / p.tan(fov / 2.0)
		p.perspective(fov, p.width / p.height, cameraZ / 100.0, cameraZ * 100.0)
		// Strokes keep a constant screen width
		p.linePerspective(false)

		p.push()
		// Turn the world around the eye: the default camera, eyeZ in front of the origin
		const eyeZ = p.height / 2 / Math.tan(Math.PI / 6)
		p.translate(0, 0, eyeZ)
		// Out by 120° and back: two thirds of the travel of a whole turn
		p.rotate((Math.PI / 3) * (1 - Math.cos(loop)), axis)
		p.translate(0, 0, -eyeZ)
		p.rotateX(angles[0])
		p.rotateY(angles[1])
		p.rotateZ(angles[2])
		p.translate(offset[0], offset[1], offset[2])
		p.model(geometry)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "cubegrid_motion",
	})
}

new p5(sketch)
