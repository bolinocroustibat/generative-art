import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 px square
const BASE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let W = BASE
	let H = BASE

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL so each vertex keeps its own fill, like Processing's P2D renderer
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const withAlpha = (c: p5.Color, alpha: number): p5.Color => {
		const out = p.color(c)
		out.setAlpha(alpha)
		return out
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Shapes overlap in draw order, all at z = 0
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.background(250)

		const unit = p.min(p.width, p.height) / BASE
		W = p.width / unit
		H = p.height / unit

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(unit)
		p.strokeWeight(1)
		builds()
		birds()
		circles()
		p.pop()
	}

	// Short noise-driven dashed trails
	const birds = (): void => {
		const des1 = p.random(1000)
		const det1 = p.random(0.01)
		for (let j = 0; j < 100; j++) {
			let x = p.random(W)
			// The original also draws y over the width
			let y = p.random(W)
			const vel = 4
			p.stroke(withAlpha(rcol(), 200))
			for (let i = 0; i < 100; i++) {
				const ang = p.noise(des1 + x * det1, des1 + y * det1) * p.TAU * 5
				const nx = x + p.cos(ang) * vel
				const ny = y + p.sin(ang) * vel
				if (i % 2 === 0) p.line(nx, ny, x, y)
				x = nx
				y = ny
			}
		}
	}

	// Rotated gradient tiles with soft shadows
	const builds = (): void => {
		const des1 = p.random(1000)
		const det1 = p.random(0.001)
		// Unused draws kept so the random sequence matches the original
		p.random(1000)
		p.random(0.001)
		const des3 = p.random(1000)
		const det3 = p.random(0.01)

		const count = p.round((1000 * W * H) / (BASE * BASE))
		for (let i = 0; i < count; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const s = p.pow(p.noise(des3 + x * det3, des3 + y * det3), 1.1)
			const w = BASE * 0.1 * s
			const h = w * p.random(0.8, 1.2)
			const a = p.noise(des1 + x * det1, des1 + y * det1) * p.TAU * 4

			p.stroke(0, 20)
			p.push()
			p.translate(x, y)
			p.rotate(a)
			boxShadow(w, h, p.min(w, h) * 0.8, rcol(), p.random(80) * p.random(1))
			plane(w, h, rcol(), rcol(), 255 * p.random(1), 255 * p.random(1))
			plane(
				w * 0.1,
				h * 0.1,
				rcol(),
				rcol(),
				255 * p.random(0.5, 1),
				255 * p.random(0.5, 1),
			)
			p.pop()
		}
	}

	const circles = (): void => {
		const points: p5.Vector[] = []
		const tries = p.round((10000 * W * H) / (BASE * BASE))
		for (let i = 0; i < tries; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const s = BASE * p.random(0.1, 0.4) * p.random(0.2, 1)
			let add = true
			for (const q of points) {
				if (p.dist(x, y, q.x, q.y) < (q.z + s) * 0.55) {
					add = false
					break
				}
			}
			if (add) points.push(p.createVector(x, y, s))
		}

		for (const q of points) {
			const col = rcol()
			const str = rcol()

			p.noStroke()
			arc2(q.x, q.y, q.z, q.z * 3, 0, p.TAU, rcol(), 80, 0)
			arc2(q.x, q.y, q.z, q.z * 1.4, 0, p.TAU, rcol(), 250, 0)

			p.stroke(str)
			p.fill(withAlpha(col, 20))
			p.ellipse(q.x, q.y, q.z, q.z)

			const seg = p.floor(q.z * p.PI * 0.1)
			const da = p.TAU / seg
			p.fill(withAlpha(col, 2))
			p.stroke(withAlpha(str, 240))
			for (let j = 0; j < seg; j++) {
				p.arc(q.x, q.y, q.z * 1.1, q.z * 1.1, da * j, da * (j + 0.2))
			}

			p.stroke(withAlpha(rcol(), 80))
			p.noFill()
			p.line(q.x - q.z * 0.4, q.y - 0.5, q.x + q.z * 0.4, q.y - 0.5)
			p.line(q.x - 0.5, q.y - q.z * 0.4, q.x - 0.5, q.y + q.z * 0.4)
			p.ellipse(q.x, q.y, q.z * 0.9, q.z * 0.9)
			p.noStroke()
			arc2(q.x, q.y, q.z * 0.9, q.z * 0.8, 0, p.TAU, p.color(255), 60, 0)

			arc2(q.x, q.y, q.z * 0.12, q.z * 0.12 * 2, 0, p.TAU, rcol(), 80, 0)
			p.fill(rcol())
			p.ellipse(q.x, q.y, q.z * 0.12, q.z * 0.12)
			p.fill(rcol())
			p.ellipse(q.x, q.y, q.z * 0.08, q.z * 0.08)
		}
	}

	// Quad with two vertex fills, drawn with the current stroke
	const gradientQuad = (
		points: [number, number][],
		c1: p5.Color,
		c2: p5.Color,
	): void => {
		p.beginShape()
		p.fill(c1)
		p.vertex(points[0][0], points[0][1])
		p.vertex(points[1][0], points[1][1])
		p.fill(c2)
		p.vertex(points[2][0], points[2][1])
		p.vertex(points[3][0], points[3][1])
		p.endShape(p.CLOSE)
	}

	const boxShadow = (
		w: number,
		h: number,
		b: number,
		col: p5.Color,
		alp: number,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		const c1 = withAlpha(col, alp)
		const c2 = withAlpha(col, 0)
		gradientQuad(
			[
				[-mw, -mh],
				[mw, -mh],
				[mw + b, -mh - b],
				[-mw - b, -mh - b],
			],
			c1,
			c2,
		)
		gradientQuad(
			[
				[mw, -mh],
				[mw, mh],
				[mw + b, mh + b],
				[mw + b, -mh - b],
			],
			c1,
			c2,
		)
		gradientQuad(
			[
				[mw, mh],
				[-mw, mh],
				[-mw - b, mh + b],
				[mw + b, mh + b],
			],
			c1,
			c2,
		)
		gradientQuad(
			[
				[-mw, mh],
				[-mw, -mh],
				[-mw - b, -mh - b],
				[-mw - b, mh + b],
			],
			c1,
			c2,
		)
	}

	const plane = (
		w: number,
		h: number,
		c1: p5.Color,
		c2: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		gradientQuad(
			[
				[-mw, -mh],
				[mw, -mh],
				[mw, mh],
				[-mw, mh],
			],
			withAlpha(c1, alp1),
			withAlpha(c2, alp2),
		)
	}

	// Ring whose alpha fades from the inner to the outer radius
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const amp = a2 - a1
		const ma = p.map(amp, 0, p.TAU, 0, 1)
		const cc = p.max(2, p.floor(p.max(r1, r2) * p.PI * ma))
		const da = amp / cc
		const inner = withAlpha(col, alp1)
		const outer = withAlpha(col, alp2)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < cc; i++) {
			const ang = a1 + da * i
			const ax = x + p.cos(ang) * r1
			const ay = y + p.sin(ang) * r1
			const bx = x + p.cos(ang + da) * r1
			const by = y + p.sin(ang + da) * r1
			const cx = x + p.cos(ang + da) * r2
			const cy = y + p.sin(ang + da) * r2
			const dx = x + p.cos(ang) * r2
			const dy = y + p.sin(ang) * r2
			p.fill(inner)
			p.vertex(ax, ay)
			p.vertex(bx, by)
			p.fill(outer)
			p.vertex(cx, cy)
			p.fill(inner)
			p.vertex(ax, ay)
			p.fill(outer)
			p.vertex(cx, cy)
			p.vertex(dx, dy)
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "papariri",
	})
}

new p5(sketch)
