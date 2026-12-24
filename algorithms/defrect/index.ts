import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import noiseFragment from "./noiseShadow.frag?raw"
import noiseVertex from "./noiseShadow.vert?raw"

// Drawn in a 960 x 960 space, scaled and centered on the canvas
const SPACE = 960

type Vec = { x: number; y: number }
type Quad = [Vec, Vec, Vec, Vec]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[]
	let noiseShader: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL to run the grain shader on the quads; the drawing is flat 2D
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		noiseShader = p.createShader(noiseVertex, noiseFragment)

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const colorWithAlpha = (hex: string, alpha: number): p5.Color => {
		const c = p.color(hex)
		c.setAlpha(alpha)
		return c
	}

	// A quad shaded from one edge to the opposite one
	const showQuad = ([p1, p2, p3, p4]: Quad): void => {
		const col = rcol()
		let alp1 = p.random(250)
		const alp2 = p.random(250)
		let alp3 = p.random(250)
		const alp4 = p.random(250)
		if (p.random(1) < 0.5) {
			alp1 = alp2
			alp3 = alp4
		} else {
			alp1 = alp4
			alp3 = alp2
		}
		p.beginShape()
		p.fill(colorWithAlpha(col, alp1))
		p.vertex(p1.x, p1.y)
		p.fill(colorWithAlpha(col, alp2))
		p.vertex(p2.x, p2.y)
		p.fill(colorWithAlpha(col, alp3))
		p.vertex(p3.x, p3.y)
		p.fill(colorWithAlpha(col, alp4))
		p.vertex(p4.x, p4.y)
		p.endShape(p.CLOSE)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.blendMode(p.BLEND)
		p.background(0)
		p.blendMode(p.ADD)

		p.push()
		const scale = p.min(p.width, p.height) / SPACE
		p.scale(scale)
		p.translate(-SPACE / 2, -SPACE / 2)

		p.random(100)

		// A grid of points, quads between them, some edges pushed apart
		const cc = p.floor(p.random(8, 15))
		const ss = SPACE / cc
		const vertices: Vec[][] = []
		for (let i = 0; i < cc; i++) {
			vertices.push([])
			for (let j = 0; j < cc; j++) {
				vertices[i].push({ x: (i + 0.5) * ss, y: (j + 0.5) * ss })
			}
		}
		const quads: Quad[] = []
		for (let j = 0; j < cc - 1; j++) {
			for (let i = 0; i < cc - 1; i++) {
				quads.push([
					vertices[i][j],
					vertices[i + 1][j],
					vertices[i + 1][j + 1],
					vertices[i][j + 1],
				])
			}
		}
		for (let i = 0; i < cc * cc * 0.3; i++) {
			const q = quads[p.floor(p.random(quads.length))]
			const des = ss * 0.25
			const vertical = p.random(1) < 0.5
			const first = p.random(1) < 0.5
			if (vertical) {
				if (first) {
					q[0].y -= des
					q[3].y += des
				} else {
					q[1].y -= des
					q[2].y += des
				}
			} else if (first) {
				q[0].x -= des
				q[1].x += des
			} else {
				q[3].x -= des
				q[2].x += des
			}
		}

		p.stroke(0)
		p.strokeWeight(2)
		for (const q of quads) {
			rcol()
			p.random(255)
			noiseShader.setUniform("displace", p.random(100))
			p.shader(noiseShader)
			showQuad(q)
		}
		p.resetShader()
		p.pop()
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "defrect",
	})
}

new p5(sketch)
