import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"
import noiseFragment from "./noise.frag?raw"
import noiseVertex from "./noise.vert?raw"

type Square = { x: number; y: number; z: number }
type Point = { x: number; y: number }

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let noiseShader: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL to run the grain shader on the gradients; everything else is flat 2D
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		noiseShader = p.createShader(noiseVertex, noiseFragment)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (alpha = 255): p5.Color => {
		const c = p.color(colors[p.floor(p.random(colors.length))])
		c.setAlpha(alpha)
		return c
	}

	const grain = (displace: number): void => {
		noiseShader.setUniform("displace", displace)
		p.shader(noiseShader)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		p.background(240)
		p.push()
		const scale = p.min(p.width, p.height) / SPACE
		p.scale(scale)
		p.translate(-SPACE / 2, -SPACE / 2)
		p.rectMode(p.CENTER)
		p.noStroke()

		const rects: Square[] = []
		for (let i = 0; i < 80; i++) {
			let x = p.random(-200, SPACE + 200)
			let y = p.random(-200, SPACE + 200)
			x -= x % 20
			y -= y % 20
			const s = 20 + p.floor(p.random(30) * p.random(0.4, 1)) * 10
			rects.push({ x, y, z: s })
		}

		// Background triangles, each vertex its own color, through the grain shader
		const tris = triangulatePoints(rects)
		let displace = 0
		p.beginShape(p.TRIANGLES)
		for (const t of tris) {
			displace = p.random(100)
			for (const v of t) {
				p.fill(rcol(p.random(p.random(200, 220), 255)))
				p.vertex(v.x, v.y)
			}
		}
		grain(displace)
		p.endShape()
		p.resetShader()

		const points: Point[] = []
		for (let i = 0; i < 140; i++) {
			let x = p.random(-200, SPACE + 200)
			let y = p.random(-200, SPACE + 200)
			const s = 10 * p.floor(p.random(1, p.random(1, 5)))
			x -= x % 20
			y -= y % 20
			p.fill(rcol(p.random(200, 255)))
			p.rect(x, y, s, s)
			if (!points.some((o) => p.dist(x, y, o.x, o.y) < 1)) points.push({ x, y })
		}

		// Light mesh over the points, one corner of each triangle glowing
		const sel = p.floor(p.random(3))
		p.stroke(240, 70)
		p.strokeWeight(scale)
		p.beginShape(p.TRIANGLES)
		for (const t of triangulatePoints(points)) {
			t.forEach((v, k) => {
				p.fill(255, sel === k ? p.random(120) : 0)
				p.vertex(v.x, v.y)
			})
		}
		p.endShape()

		p.noStroke()
		p.fill(240)
		for (const pt of points) p.ellipse(pt.x, pt.y, 4, 4)

		for (const r of rects) {
			const h = r.z * 0.5
			const bs = r.z * 0.03

			p.beginShape()
			p.fill(rcol(250))
			p.vertex(r.x - h, r.y - h)
			p.vertex(r.x + h, r.y - h)
			p.fill(rcol(240))
			p.vertex(r.x + h, r.y + h - bs)
			p.vertex(r.x - h, r.y + h - bs)
			p.endShape(p.CLOSE)

			p.beginShape()
			p.fill(rcol(250))
			p.vertex(r.x - h, r.y + h)
			p.vertex(r.x - h, r.y + h - bs)
			p.fill(rcol(250))
			p.vertex(r.x + h, r.y + h - bs)
			p.vertex(r.x + h, r.y + h)
			p.endShape(p.CLOSE)

			// Side glow fading to the left
			grain(p.random(100))
			p.beginShape()
			p.fill(rcol(p.random(240)))
			p.vertex(r.x - h, r.y - h)
			p.vertex(r.x - h, r.y + h)
			p.fill(rcol(0))
			p.vertex(r.x - r.z, r.y + r.z)
			p.vertex(r.x - r.z, r.y - r.z)
			p.endShape(p.CLOSE)
			p.resetShader()

			if (p.random(1) < 0.5) {
				const cx = r.x
				const cy = r.y - bs * 0.5
				const ss = r.z * p.random(0.1, 0.4)
				const rr = ss * 0.5
				const ang = p.random(p.TAU)
				const dd = p.random(4, 20)
				const dx = p.cos(ang + p.HALF_PI) * rr * dd
				const dy = p.sin(ang + p.HALF_PI) * rr * dd

				// Long fading trail behind the circle
				grain(p.random(100))
				const col = p.color(colors[p.floor(p.random(colors.length))])
				const a = { x: cx + p.cos(ang) * rr, y: cy + p.sin(ang) * rr }
				const b = {
					x: cx + p.cos(ang + p.PI) * rr,
					y: cy + p.sin(ang + p.PI) * rr,
				}
				p.beginShape()
				col.setAlpha(250)
				p.fill(col)
				p.vertex(a.x, a.y)
				p.vertex(b.x, b.y)
				col.setAlpha(0)
				p.fill(col)
				p.vertex(b.x + dx, b.y + dy)
				p.vertex(a.x + dx, a.y + dy)
				p.endShape(p.CLOSE)
				p.resetShader()

				p.fill(rcol())
				p.ellipse(cx, cy, ss, ss)
				p.fill(rcol())
				if (p.random(1) < 0.5) {
					const amp = p.random(0.4, 0.8)
					p.ellipse(cx, cy, ss * amp, ss * amp)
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
		algorithmName: "ccshd",
	})
}

new p5(sketch)
