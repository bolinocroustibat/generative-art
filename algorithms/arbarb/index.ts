import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	// A black stalk with dots bunching up towards its tip
	const three = (x: number, y: number, s: number): void => {
		p.stroke(0)
		p.line(x, y, x, y - s)

		const sub = 10
		const pwr = p.random(0.5, 0.8)
		for (let i = 0; i < sub; i++) {
			const v = (i / (sub - 1)) ** pwr
			p.ellipse(x, y - v * s, 2, 2)
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(230)

		// Drawn in a space whose shorter side is 960, scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		const spaceWidth = p.width / unit
		const spaceHeight = p.height / unit
		p.push()
		p.scale(unit)

		const points: p5.Vector[] = []
		for (let i = 0; i < 40; i++) {
			let xx = p.random(spaceWidth)
			let yy = p.random(p.random(spaceHeight), spaceHeight)
			xx -= xx % 5
			yy -= yy % 5
			const ss = p.map(yy, 0, spaceHeight, 90, 200)

			const tooClose = points.some((o) => p.dist(xx, yy, o.x, o.y) < 20)
			if (!tooClose) points.push(p.createVector(xx, yy, ss))
		}

		p.noStroke()
		p.fill(0)
		for (const point of points) {
			p.ellipse(point.x, point.y, point.z * 0.1, point.z * 0.02)
			three(point.x, point.y, point.z)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "arbarb",
	})
}

new p5(sketch)
