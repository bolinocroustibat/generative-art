import p5 from "p5"
import {
	getCanvasDimensions,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of ojosss: the same hundred wireframed spheres, built once into one model, and
// the whole cloud turns slowly about the center of its cube, swinging sideways and tipping forward
// a little. At time 0 it is the still's picture; it loops.
// Drawn in a 960 x 960 space, scaled to the canvas.
const SPACE = 960
// Swing of the cloud about the vertical axis and tip about the horizontal one, in radians
const SWING = 0.45
const TIP = 0.3

const sketch = (p: p5) => {
	let seed: number
	let cloud: p5.Geometry | undefined

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		if (cloud) p.freeGeometry(cloud)
		p.randomSeed(seed)
		p.noiseSeed(seed)
		cloud = p.buildGeometry(() => {
			p.fill(255)
			p.stroke(0)
			p.strokeWeight(1)
			for (let i = 0; i < 100; i++) {
				p.push()
				p.rotateX(p.HALF_PI)
				p.translate(
					SPACE * p.random(-0.5, 0.5),
					SPACE * p.random(-0.5, 0.5),
					SPACE * p.random(-0.5, 0.5),
				)
				p.sphere(20)
				p.pop()
			}
		})
	}

	p.draw = (): void => {
		if (!cloud) return
		const phase = loopPhase(p)
		p.resetMatrix()
		p.background(0)
		p.scale(p.max(p.width, p.height) / SPACE)
		p.rotateY(SWING * Math.sin(phase))
		p.rotateX((TIP * (1 - Math.cos(phase))) / 2)
		p.model(cloud)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "ojosss_motion",
	})
}

new p5(sketch)
