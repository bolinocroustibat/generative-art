import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 800
const BASE_W = 600
const BASE_H = 800

// floresTriangulos (2014): a dot grid growing toward the edges, nested triangles,
// a soft vertical shadow, a cloud of pale rings and a small moon. Fixed colors.
const sketch = (p: p5) => {
	let seed: number
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(9999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const w = p.width / unit
		const h = p.height / unit
		// Keep the composition at its original spot, centered in the canvas
		const ox = (w - BASE_W) / 2
		const oy = (h - BASE_H) / 2
		const width = BASE_W
		const height = BASE_H

		p.push()
		p.scale(unit)
		p.background("#D7D3CE")
		p.translate(ox, oy)

		const t = 20
		p.noStroke()
		p.fill(250, 20)
		for (let j = Math.floor(-oy / t) - 1; j < (h - oy) / t + 1; j++) {
			for (let i = Math.floor(-ox / t) - 1; i < (w - ox) / t + 1; i++) {
				const x = i * t + t / 2
				const y = j * t + t / 2
				const dis = p.dist(width / 2, height / 2, x, y)
				const tam = (t * dis) / height
				p.ellipse(x, y, tam, tam)
			}
		}

		p.noFill()
		for (let i = 0; i < 200; i++) {
			const x = width / 2
			const y = height / 2
			const da = p.TWO_PI / 3
			const ang = -p.PI / 2
			const tt = i * 10
			p.strokeWeight(p.map(i, 0, 200, 0.1, 3))
			p.stroke(0, p.map(i, 0, 200, 10, 40))
			p.triangle(
				x + p.cos(ang) * tt,
				y + p.sin(ang) * tt,
				x + p.cos(ang + da) * tt,
				y + p.sin(ang + da) * tt,
				x + p.cos(ang + da * 2) * tt,
				y + p.sin(ang + da * 2) * tt,
			)
		}

		p.strokeWeight(1)
		for (let i = 0; i < 80; i++) {
			const xx = width * 0.66 + i
			p.stroke(5, p.map(i, 0, 80, 30, 0))
			p.line(xx, -oy, xx, h - oy)
		}

		for (let i = 0; i < 300; i++) {
			const ang = p.random(p.TWO_PI)
			const dis = p.random(200)
			const tam = dis / 4
			const x = width / 2 + p.cos(ang) * dis
			const y = height / 2 + p.sin(ang) * dis
			p.strokeWeight(tam / 10)
			p.stroke(p.random(248, 252), p.random(248, 252), p.random(248, 252))
			p.noFill()
			p.ellipse(x, y, tam, tam)
		}

		p.noStroke()
		p.fill(250, 60)
		p.ellipse(width * 0.25, height * 0.25, width * 0.2, width * 0.2)
		p.stroke(250, 60)
		p.noFill()
		for (let i = 0; i < 10; i++) {
			// Integer division in the original: always 1.5
			p.strokeWeight(1.5 - Math.floor(i / 10))
			const ttt = width * 0.2 + (i + 1) * 10
			p.ellipse(width * 0.25, height * 0.25, ttt, ttt)
		}

		p.noStroke()
		p.fill("#F2ECB1")
		for (let i = 0; i < 3; i++) {
			const d = width * 0.04
			const ttt = d - (d / 2.3) * i
			p.ellipse(width * 0.25 + d * i, height * 0.25, ttt, ttt)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
			generate()
		},
		algorithmName: "florestriangulos",
	})
}

new p5(sketch)
