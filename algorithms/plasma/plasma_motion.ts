import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Ball = {
	x: number
	y: number
	s: number
	color: p5.Color
	// Motion only: where each ball starts in its bobbing
	phase: number
}

// How far a ball bobs toward the viewer and up and down, in fractions of its diameter
const BOB_Z = 0.25
const BOB_Y = 0.06
// How far the view swings around the vertical axis, in radians
const SWING = 0.12

// Moving version of plasma: each sphere bobs toward the viewer and back, and a little up and down,
// once per loop with its own phase, so neighbours slide into and out of each other, while the view
// swings gently around the vertical axis. At time 0 it is the still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let balls: Ball[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		balls = []

		for (let i = 0; i < 100; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.min(p.width, p.height) * p.random(0.1, 0.3)
			const add = balls.every((b) => p.dist(x, y, b.x, b.y) >= (s + b.s) * 0.5)
			if (add) balls.push({ x, y, s, color: rcol(), phase: 0 })
		}

		// Motion only, after every draw of the still
		for (const ball of balls) ball.phase = p.random(p.TAU)
	}

	p.draw = (): void => {
		if (balls.length === 0) return

		const loop = loopPhase(p)
		p.background(0)
		p.push()
		// A default perspective camera: the z = 0 plane maps to the canvas pixels
		const fov = p.PI / 3
		const eyeZ = p.height / 2 / p.tan(fov / 2)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		p.perspective(fov, p.width / p.height, eyeZ / 10, eyeZ * 10)
		p.rotateY(Math.sin(loop) * SWING)
		p.translate(-p.width / 2, -p.height / 2, 0)
		p.lights()

		// Drawn in a 640 x 640 space
		const unit = p.min(p.width, p.height) / 640
		p.stroke(0)
		p.strokeWeight(unit)

		for (const ball of balls) {
			const bob = Math.sin(loop + ball.phase) - Math.sin(ball.phase)
			const lift = Math.sin(2 * loop + ball.phase) - Math.sin(ball.phase)
			p.fill(ball.color)
			p.push()
			p.translate(ball.x, ball.y + lift * ball.s * BOB_Y, bob * ball.s * BOB_Z)
			// The sphere mesh is stroked in black; p5 only strokes up to 24 segments
			p.sphere(ball.s * 0.5, 24, 24)
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "plasma/plasma_motion",
	})
}

new p5(sketch)
