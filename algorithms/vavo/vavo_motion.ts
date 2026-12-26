import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960
const SUB = 16
// Radius of the circle each noise field travels in one loop
const DRIFT = 0.2

// Moving version of vavo: the same grid of 3D crosses tumbles as a wave. Each of the three noise
// fields that turn the crosses is sampled along a circle that starts at the still's sample, so
// at time 0 it is the still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let da1 = 0
	let da2 = 0
	let da3 = 0
	let fills: p5.Color[] = []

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
		da1 = p.random(0.001)
		da2 = p.random(0.001)
		da3 = p.random(0.001)
		fills = []
		for (let k = 0; k < SUB * SUB; k++) {
			fills.push(getRandomColor(p, colors))
		}
	}

	p.draw = (): void => {
		if (fills.length === 0) return

		const loop = loopPhase(p)
		// Offsets along the circle: zero at time 0
		const along = Math.sin(loop) * DRIFT
		const across = (Math.cos(loop) - 1) * DRIFT
		const z = seed * 0.01

		p.background(0)
		p.push()
		p.scale(p.max(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		p.lights()
		p.noStroke()

		// A grid of 3D crosses, each turned by three noise fields
		const ss = SPACE / SUB
		for (let j = 0; j < SUB; j++) {
			for (let i = 0; i < SUB; i++) {
				const xx = (i + 0.5) * ss
				const yy = (j + 0.5) * ss
				p.push()
				p.translate(xx, yy)
				p.rotateX(
					simplexNoise(xx * da1 + along, yy * da1, z + across) * p.TAU * 2,
				)
				p.rotateY(
					simplexNoise(xx * da2, z + across, yy * da2 + along) * p.TAU * 2,
				)
				p.rotateZ(
					simplexNoise(z + across, xx * da3 + along, yy * da3) * p.TAU * 2,
				)
				p.fill(fills[j * SUB + i])
				p.box(ss * 1.1, ss * 0.1, ss * 0.1)
				p.box(ss * 0.1, ss * 1.1, ss * 0.1)
				p.box(ss * 0.1, ss * 0.1, ss * 1.1)
				p.pop()
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "vavo/vavo_motion",
	})
}

new p5(sketch)
