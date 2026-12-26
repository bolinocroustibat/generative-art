import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const ALGORITHM_NAME = "fachada/fachada_motion"

// How far the facade rocks around its tilt axis, and how far it sways in its own plane
const SWING = 0.35
const SWAY = 0.06

// Moving version of fachada: the same zigzag facade of boxes, rocking back and forth around its
// tilt while it sways slightly in its own plane. At time 0 the picture is the still's; it loops
// seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let facade: p5.Geometry | undefined
	let rotation = 0
	let unit = 1
	let swingPhase = 0
	let swayPhase = 0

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
		if (facade) p.freeGeometry(facade)
		facade = undefined
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in a 960 x 960 space, scaled to cover the canvas
		const size = p.max(p.width, p.height)
		unit = size / 960

		rotation = p.random(-2, 2)
		const cc = p.floor(p.random(5, 100))
		const ss = (960 * unit * 3) / cc
		const dd = ss * cc * 0.5
		const amp = p.random(0.38, 0.44)

		facade = p.buildGeometry(() => {
			for (let j = 0; j < cc * 2; j++) {
				for (let i = 0; i < cc * 2; i++) {
					p.push()
					p.translate(ss * i - dd, ss * i - dd, j * ss * 0.5 - dd)
					box(ss, ss, ss * amp)
					p.pop()
				}
			}
		})

		// Motion only, drawn after every random call of the still
		swingPhase = p.random(p.TWO_PI)
		swayPhase = p.random(p.TWO_PI)
	}

	p.draw = (): void => {
		if (!facade) return
		const loop = loopPhase(p)
		p.background(0)

		// Orthographic camera at (h / 2) / tan(PI / 6), near = z / 10, far = z * 10
		const eyeZ = (480 * unit) / p.tan(p.PI / 6)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		p.ortho(
			-p.width / 2,
			p.width / 2,
			-p.height / 2,
			p.height / 2,
			eyeZ / 10,
			eyeZ * 10,
		)

		// Both terms are zero at time 0
		const swing = (Math.sin(loop + swingPhase) - Math.sin(swingPhase)) * SWING
		const sway = (Math.sin(loop + swayPhase) - Math.sin(swayPhase)) * SWAY

		p.push()
		p.translate(0, 0, -1000 * unit)
		p.rotateZ(sway)
		p.rotateY(p.HALF_PI)
		p.rotateX(p.HALF_PI)
		p.rotateZ(p.PI * 0.25)
		p.rotateX(rotation + swing)
		p.stroke(0)
		p.strokeWeight(1)
		p.model(facade)
		p.pop()
	}

	// Box whose six faces each take a random palette color
	const box = (w: number, h: number, d: number): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		const md = d * 0.5
		const faces: [number, number, number][][] = [
			[
				[-mw, -mh, -md],
				[mw, -mh, -md],
				[mw, mh, -md],
				[-mw, mh, -md],
			],
			[
				[-mw, -mh, md],
				[mw, -mh, md],
				[mw, mh, md],
				[-mw, mh, md],
			],
			[
				[-mw, -mh, -md],
				[mw, -mh, -md],
				[mw, -mh, md],
				[-mw, -mh, md],
			],
			[
				[-mw, mh, -md],
				[mw, mh, -md],
				[mw, mh, md],
				[-mw, mh, md],
			],
			[
				[-mw, -mh, -md],
				[-mw, mh, -md],
				[-mw, mh, md],
				[-mw, -mh, md],
			],
			[
				[mw, -mh, -md],
				[mw, mh, -md],
				[mw, mh, md],
				[mw, -mh, md],
			],
		]
		for (const face of faces) {
			p.fill(getRandomColor(p, colors))
			p.beginShape()
			for (const [x, y, z] of face) p.vertex(x, y, z)
			p.endShape(p.CLOSE)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: ALGORITHM_NAME,
	})
}

new p5(sketch)
