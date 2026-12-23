import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The original only draws white stars on a near-black background: no palette.
const sketch = (p: p5) => {
	let seed: number

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for per-vertex fill gradients, like Processing's P2D
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(10)

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()

		const size = p.min(p.width, p.height)
		const c1 = p.color(255, 255)
		const c2 = p.color(255, 40)
		for (let i = 0; i < 50; i++) {
			const xx = p.random(p.width)
			const yy = p.random(p.height)
			const s = size * p.random(0.5)
			p.fill(255, 20)
			p.ellipse(xx, yy, s * 0.1, s * 0.1)
			estrella(
				xx,
				yy,
				s * p.random(0.5, 0.8),
				s,
				p.random(p.TAU),
				p.floor(p.random(350, 540)),
				c1,
				c2,
			)
			// The last fill of estrella (c1) is still active
			p.fill(c1)
			p.ellipse(xx, yy, s * 0.02, s * 0.02)
		}
		p.pop()
	}

	// Ring of thin spikes fading from the inner radius to the tips.
	// The angle argument is unused, as in the original.
	const estrella = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		_a: number,
		seg: number,
		c1: p5.Color,
		c2: p5.Color,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const da = p.TAU / seg
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < seg; i++) {
			const a1 = da * i
			const a2 = da * (i + 0.5)
			p.fill(c1)
			p.vertex(x + p.cos(a1) * r1, y + p.sin(a1) * r1)
			p.fill(c2)
			p.vertex(x + p.cos(a2) * r2, y + p.sin(a2) * r2)
			p.fill(c1)
			p.vertex(x + p.cos(a1 + da) * r1, y + p.sin(a1 + da) * r1)
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "moscas",
	})
}

new p5(sketch)
