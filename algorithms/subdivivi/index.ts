import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Square = { x: number; y: number; s: number }

// Black outlines on white: the original declares a palette it never uses
const sketch = (p: p5) => {
	let seed: number

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.background(255)
		p.randomSeed(seed)

		// Processing keeps stroke weight constant with depth
		p.linePerspective(false)
		const fov = p.PI / p.random(1.1, 3)
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 100, cameraZ * 100)

		p.push()
		p.translate(0, 0, (-400 * p.height) / 960)
		const ma = p.PI * 0.1
		p.rotateX(p.random(-ma, ma))
		p.rotateY(p.random(-ma, ma))
		p.rotateZ(p.random(-ma, ma))

		const size = 5
		const squares: Square[] = [
			{
				x: -p.width * size * 0.5,
				y: -p.height * size * 0.5,
				s: p.width * size,
			},
		]
		const sub = p.floor(p.random(20, 1000))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(squares.length * p.random(1)))
			const r = squares[ind]
			const md = r.s * 0.5
			squares.push({ x: r.x, y: r.y, s: md })
			squares.push({ x: r.x + md, y: r.y, s: md })
			squares.push({ x: r.x + md, y: r.y + md, s: md })
			squares.push({ x: r.x, y: r.y + md, s: md })
			squares.splice(ind, 1)
		}

		// Segment length of the 960 px original
		const step = (8 * p.width) / 960
		p.fill(255)
		p.stroke(0)
		p.strokeWeight(1)
		for (const r of squares) {
			const hh = r.s
			const cx = r.x + r.s * 0.5
			const cy = r.y + r.s * 0.5
			const div = p.floor(r.s / step)
			const xs = [r.x, r.x + r.s, r.x + r.s, r.x]
			const ys = [r.y, r.y, r.y + r.s, r.y + r.s]

			for (let j = 0; j < div; j++) {
				const v1 = j / div
				const v2 = (j + 1) / div
				for (let k = 0; k < 4; k++) {
					const x1 = p.lerp(xs[k], xs[(k + 1) % 4], v1)
					const y1 = p.lerp(ys[k], ys[(k + 1) % 4], v1)
					const x2 = p.lerp(xs[k], xs[(k + 1) % 4], v2)
					const y2 = p.lerp(ys[k], ys[(k + 1) % 4], v2)

					p.beginShape()
					p.vertex(cx, cy, hh * 0.5)
					p.vertex(x1, y1, hh)
					p.vertex(x2, y2, hh)
					p.endShape()

					p.beginShape()
					p.vertex(x1, y1, 0)
					p.vertex(x2, y2, 0)
					p.vertex(x2, y2, hh)
					p.vertex(x1, y1, hh)
					p.endShape()
				}
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "subdivivi",
	})
}

new p5(sketch)
