import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of traer: the same additive gradient squares sinking into a perspective space.
// Each square grows and shrinks about its center, the ten depth layers one after the other, so the
// pulse passes through the depth. At time 0 it is the still's picture; it loops.

// Share of its size by which a square pulses
const PULSE = 0.08

type Square = {
	x: number
	y: number
	z: number
	r: number
	red: number
	green: number
	blue: number
	a1: number
	a2: number
	// Which side carries the bright edge
	right: boolean
	offset: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let squares: Square[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(99999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		squares = []

		// Drawn in a space where the short side of the canvas is 960 units
		const unit = p.min(p.width, p.height) / 960
		const w = p.width / unit
		const h = p.height / unit

		const count = p.floor((110 * w * h) / 960 ** 2)
		for (let i = 0; i < count; i++) {
			let x = w * p.random(1)
			let y = h * p.random(1)
			const layer = p.floor(p.random(10))
			x -= x % 20
			y -= y % 20
			const r = 2 ** p.floor(p.random(7)) * 10 * 0.5
			const col = p.color(colors[p.floor(p.random(colors.length))])
			let a1 = 90
			let a2 = 5
			if (p.random(1) < 0.5) [a1, a2] = [a2, a1]
			const right = p.random(1) < 0.5
			squares.push({
				x,
				y,
				z: 20 * layer,
				r,
				red: p.red(col),
				green: p.green(col),
				blue: p.blue(col),
				a1,
				a2,
				right,
				offset: (layer / 10) * Math.PI * 2,
			})
		}
	}

	p.draw = (): void => {
		const phase = loopPhase(p)
		p.resetMatrix()
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.blendMode(p.BLEND)
		p.background(0)
		p.blendMode(p.ADD)
		p.noStroke()

		// Perspective camera looking at the canvas plane, top-left origin
		const eyeZ = p.height / 2 / Math.tan(p.PI / 6)
		p.perspective(p.PI / 3, p.width / p.height, eyeZ / 10, eyeZ * 10)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(p.min(p.width, p.height) / 960)

		for (const sq of squares) {
			const { x, y } = sq
			// Zero at time 0, back to zero after a whole loop
			const r =
				sq.r * (1 + PULSE * (Math.sin(phase - sq.offset) + Math.sin(sq.offset)))

			// Each square sinks a little deeper than the previous one
			p.translate(0, 0, sq.z - 100)

			const fill = (alpha: number): void => {
				p.fill(sq.red, sq.green, sq.blue, alpha)
			}
			p.beginShape()
			if (sq.right) {
				fill(sq.a1)
				p.vertex(x + r, y - r)
				p.vertex(x + r, y + r)
				fill(sq.a2)
				p.vertex(x - r, y + r)
				p.vertex(x - r, y - r)
			} else {
				fill(sq.a1)
				p.vertex(x - r, y - r)
				p.vertex(x + r, y - r)
				fill(sq.a2)
				p.vertex(x + r, y + r)
				p.vertex(x - r, y + r)
			}
			p.endShape(p.CLOSE)
		}
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(99999))
			build()
		},
		algorithmName: "traer_motion",
	})
}

new p5(sketch)
