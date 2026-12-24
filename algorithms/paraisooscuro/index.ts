import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas.
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (alpha = 255): p5.Color => {
		const c = p.color(colors[p.floor(p.random(colors.length))])
		return p.color(p.red(c), p.green(c), p.blue(c), alpha)
	}

	// Palette lookup with a sharp ease toward the next color.
	const getColor = (value: number, alpha = 255): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		const c = p.lerpColor(c1, c2, (v % 1) ** 10.8)
		return p.color(p.red(c), p.green(c), p.blue(c), alpha)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		const W = SPACE
		const H = SPACE

		const desAng = p.random(1000)
		const detAng = p.random(0.0035, 0.0055) * 0.2
		const desDes = p.random(1000)
		const detDes = p.random(0.0035, 0.0055) * 0.2
		const desform = (x: number, y: number): [number, number] => {
			const ang = p.noise(desAng + x * detAng, desAng + y * detAng) * p.TAU * 2
			const des = p.noise(desDes + x * detDes, desDes + y * detDes) * 80
			return [x + Math.cos(ang) * des, y + Math.sin(ang) * des]
		}

		p.blendMode(p.BLEND)
		p.background(0, 2, 4)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(p.max(p.width, p.height) / SPACE)

		// Hills
		p.noStroke()
		for (let i = 0; i < 50; i++) {
			p.fill(rcol())
			const det = p.random(0.01)
			const y = H * p.random(0.2, 1)
			p.beginShape()
			for (let j = 0; j < W; j += 2) {
				const noi = p.constrain(p.noise(j * det) * 4 - 2, 0, 1)
				p.vertex(j, W * (0.2 - noi * 0.05) + y)
			}
			p.endShape(p.CLOSE)
		}

		// Sky gradient bands
		const sub = 1000
		p.beginShape(p.TRIANGLES)
		for (let k = 0; k < 4; k++) {
			const ic1 = p.random(colors.length)
			const dc1 = p.random(0.1) * p.random(0.4, 1) * 0.2
			const ic2 = p.random(colors.length)
			const dc2 = p.random(0.1) * p.random(0.4, 1) * 0.2
			for (let i = 0; i < sub; i++) {
				const y1 = ((i / sub) ** 4.2 * 0.8 + 0.2) * H
				const y2 = (((i + 1) / sub) ** 4.2 * 0.8 + 0.2) * H
				const a = getColor(ic1 + dc1 * (i + 1), 180)
				const b = getColor(ic1 + dc1 * i, 180)
				const c = getColor(ic2 + dc2 * i, 180)
				const d = getColor(ic2 + dc2 * (i + 1), 180)
				p.fill(a)
				p.vertex(0, y2)
				p.fill(b)
				p.vertex(0, y1)
				p.fill(c)
				p.vertex(W, y1)
				p.fill(a)
				p.vertex(0, y2)
				p.fill(c)
				p.vertex(W, y1)
				p.fill(d)
				p.vertex(W, y2)
			}
		}
		p.endShape()

		// Dark shade from the top
		const shade = (alpha: number, bottom: number): void => {
			p.beginShape(p.TRIANGLES)
			p.fill(0, alpha)
			p.vertex(0, 0)
			p.vertex(W, 0)
			p.fill(0, 0)
			p.vertex(W, bottom)
			p.fill(0, alpha)
			p.vertex(0, 0)
			p.fill(0, 0)
			p.vertex(W, bottom)
			p.vertex(0, bottom)
			p.endShape()
		}
		shade(150, H * 0.8)
		shade(130, H * 0.3)

		// Small lights on the horizon
		for (let i = 0; i < 10; i++) {
			const x = p.random(W)
			const y = H * p.random(0.16, 0.2)
			const s = p.random(4) * p.random(1) * p.random(1)
			p.noStroke()
			p.fill(rcol(250))
			p.ellipse(x, y, s, s)
			p.beginShape(p.LINES)
			p.stroke(rcol(50))
			p.vertex(x, y)
			p.stroke(rcol(0))
			p.vertex(x, H * 0.2)
			p.endShape()
		}

		// Flow lines, batched as segments
		p.noFill()
		const detCol = p.random(0.002)
		const det = p.random(0.005, 0.006) * 0.1
		p.beginShape(p.LINES)
		for (let i = 0; i < 10000; i++) {
			let x = p.random(W)
			let y = H * p.random(0.2, 1)
			const col = p.lerpColor(
				p.color(255, 40),
				getColor(p.noise(x * detCol, y * detCol) * colors.length * 2),
				0.5,
			)
			p.stroke(p.red(col), p.green(col), p.blue(col), 20)
			for (let j = 0; j < 20; j++) {
				const a = p.noise(x * det, y * det) * p.TAU * 20
				const nx = x + Math.cos(a)
				const ny = y + Math.sin(a)
				if (j < 19) {
					p.vertex(x, y)
					p.vertex(nx, ny)
				}
				x = nx
				y = ny
			}
		}
		p.endShape()

		// Stems
		const pts1: { x: number; y: number }[] = []
		const pts2: { x: number; y: number }[] = []
		p.stroke(255, 20)
		for (let i = 0; i < 100; i++) {
			const val = p.random(0.2, p.random(0.2, p.random(0.2, 1.2)))
			const x = W * p.random(p.random(0.2), p.random(0.8, 1))
			const y = H * val
			const s = p.random(8, 10) * 5
			const y2 = y - s * (val - 0.18)
			p.line(x, y, x, y2)
			const r = 2 * val
			p.beginShape()
			for (let a = 0; a < 8; a++) {
				p.vertex(
					x + Math.cos((a * p.TAU) / 8) * r,
					y2 + Math.sin((a * p.TAU) / 8) * r,
				)
			}
			p.endShape(p.CLOSE)
			pts1.push({ x, y: y2 })
			pts2.push({ x, y })
		}

		p.blendMode(p.ADD)

		// Grid of dots
		const grid = p.floor(p.random(6, 10)) * 10
		p.stroke(255, 80)
		p.beginShape(p.POINTS)
		for (let j = 0; j < grid; j++) {
			for (let i = 0; i < grid; i++) {
				p.vertex(((i + 0.5) / grid) * W, ((j + 0.5) / grid) * H)
			}
		}
		p.endShape()

		// Glowing triangles between the stem tips
		const tris = triangulatePoints(pts1)
		p.stroke(rcol(20))
		p.beginShape(p.TRIANGLES)
		for (const [a, b, c] of tris) {
			if (p.random(1) < 0.5) continue
			p.fill(rcol(90))
			for (let k = 0; k < 2; k++) {
				p.vertex(a.x, a.y)
				p.vertex(b.x, b.y)
				p.vertex(c.x, c.y)
			}
			for (const alpha of [160, 120]) {
				p.fill(rcol(alpha))
				p.vertex(a.x, a.y)
				p.fill(rcol(0))
				p.vertex(b.x, b.y)
				p.vertex(c.x, c.y)
			}
		}
		p.endShape()

		// Bent discs
		const disc = (x: number, y: number, s: number): void => {
			const r = s * 0.5
			const cc = p.floor(Math.max(8, r * Math.PI))
			const da = p.TAU / cc
			const col = rcol(240)
			const c = desform(x, y)
			p.fill(col)
			p.beginShape(p.TRIANGLES)
			let prev = desform(x + r, y)
			for (let i = 1; i <= cc; i++) {
				const cur = desform(x + Math.cos(da * i) * r, y + Math.sin(da * i) * r)
				p.vertex(cur[0], cur[1])
				p.vertex(prev[0], prev[1])
				p.vertex(c[0], c[1])
				prev = cur
			}
			p.endShape()
		}
		p.noStroke()
		for (let i = 0; i < 40; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const s = W * p.random(0.6) * p.random(p.random(1))
			p.random()
			disc(x, y, s)
			disc(x, y, s * 0.1)
		}
		p.pop()
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "paraisooscuro",
	})
}

new p5(sketch)
