import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let layer: p5.Graphics | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	// Gradient shapes need per-vertex colors: everything is drawn on a WebGL layer
	const getLayer = (): p5.Graphics => {
		if (!layer || layer.width !== p.width || layer.height !== p.height) {
			layer?.remove()
			layer = p.createGraphics(p.width, p.height, p.WEBGL)
			layer.pixelDensity(2)
		}
		return layer
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const g = getLayer()
		const gl = g.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		g.push()
		g.translate(-p.width / 2, -p.height / 2)
		g.rectMode(p.CENTER)
		g.background(colors[4 % colors.length])

		const w = p.width
		const h = p.height
		// The original rendered a 12000 x 12000 square
		const span = p.min(w, h)
		const unit = span / 12000

		const ss = span * p.random(0.041, 0.3333)
		const cc = p.floor(span / ss) - 1
		const cx = p.max(1, p.floor(w / ss) - 1)
		const cy = p.max(1, p.floor(h / ss) - 1)
		const bx = (w - ss * cx) * 0.5
		const by = (h - ss * cy) * 0.5

		const gc = (cc + 2) * 4
		const gs = span / gc
		const gx = p.ceil(w / gs)
		const gy = p.ceil(h / gs)
		g.noStroke()
		for (let j = 0; j <= gy; j++) {
			for (let i = 0; i <= gx; i++) {
				const x = i * gs
				const y = j * gs
				g.fill(255, 8)
				g.push()
				g.translate(x, y)
				g.rotate(p.PI * 0.25)
				g.rect(0, 0, gs * 0.6, gs * 0.6)
				g.pop()
				g.fill(0, 6)
				g.rect(x, y, gs * 0.25, gs * 0.25)
				g.ellipse(x + gs * 0.5, y + gs * 0.5, gs * 0.2, gs * 0.2)
			}
		}

		g.fill(colors[0])
		triLine(g, 0, 0, w, 0, gx)
		triLine(g, w, 0, w, h, gy)
		triLine(g, w, h, 0, h, gx)
		triLine(g, 0, h, 0, 0, gy)

		g.noStroke()
		const ms = ss * 0.5
		for (let j = 0; j < cy; j++) {
			for (let i = 0; i < cx; i++) {
				g.push()
				g.translate(bx + (i + 0.5) * ss, by + (j + 0.5) * ss)
				g.rotate(p.HALF_PI * 0.5)

				// The original's shadow reads the main canvas fill, which is white
				rcol()
				rectShadow(g, ss * 1.25, 140, 0)

				const ca = rcol()
				const cb = rcol()
				g.beginShape(p.TRIANGLE_FAN)
				g.fill(ca)
				g.vertex(-ms, -ms)
				g.vertex(ms, -ms)
				g.fill(cb)
				g.vertex(ms, ms)
				g.vertex(-ms, ms)
				g.endShape()

				g.beginShape(p.TRIANGLE_FAN)
				g.fill(0, 0)
				g.vertex(0, -ms)
				g.vertex(0, ms)
				g.fill(0, 80)
				g.vertex(ms, ms)
				g.vertex(ms, -ms)
				g.endShape()

				rectShadow(g, ss * 0.25, 80, 0)

				g.fill(rcol())
				g.rect(0, 0, ss * 0.2, ss * 0.2)
				g.pop()
			}
		}

		const stars = p.round((100 * w * h) / (span * span))
		for (let i = 0; i < stars; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const s = p.random(6) * unit
			const ang = p.random(p.TWO_PI)
			const amp = p.random(0.2, 0.3)
			const col = rcol()
			col.setAlpha(120)
			g.fill(col)
			star(g, x, y, s, ang, amp)
		}
		g.pop()

		p.clear()
		p.image(g, 0, 0, p.width, p.height)
	}

	const star = (
		g: p5.Graphics,
		x: number,
		y: number,
		s: number,
		ang: number,
		amp: number,
	): void => {
		const da = p.TWO_PI / 10
		const r = s * 0.5
		g.beginShape()
		for (let i = 0; i < 10; i++) {
			const a = da * i + ang
			g.vertex(x + p.cos(a) * r, y + p.sin(a) * r)
			g.vertex(
				x + p.cos(a + da * 0.5) * r * amp,
				y + p.sin(a + da * 0.5) * r * amp,
			)
		}
		g.endShape(p.CLOSE)
	}

	const rectShadow = (
		g: p5.Graphics,
		ss: number,
		a1: number,
		a2: number,
	): void => {
		const r = ss * 0.5 * p.sqrt(2)
		g.beginShape(p.TRIANGLES)
		for (let i = 0; i < 4; i++) {
			const ang = p.HALF_PI * (i + 0.5)
			g.fill(255, a1)
			g.vertex(0, 0)
			g.fill(255, a2)
			g.vertex(p.cos(ang) * r, p.sin(ang) * r)
			g.vertex(p.cos(ang + p.HALF_PI) * r, p.sin(ang + p.HALF_PI) * r)
		}
		g.endShape()
	}

	const triLine = (
		g: p5.Graphics,
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		cc: number,
	): void => {
		const dist = p.dist(x1, y1, x2, y2)
		const ang1 = p.atan2(y2 - y1, x2 - x1)
		const ang2 = ang1 + p.HALF_PI
		const dd = dist / cc
		g.beginShape(p.TRIANGLES)
		for (let i = 0; i < cc; i++) {
			const d1 = i * dd
			const d2 = (i + 1) * dd
			const dm = (d1 + d2) * 0.5
			g.vertex(x1 + p.cos(ang1) * d1, y1 + p.sin(ang1) * d1)
			g.vertex(
				x1 + p.cos(ang1) * dm + p.cos(ang2) * dd * 0.5,
				y1 + p.sin(ang1) * dm + p.sin(ang2) * dd * 0.5,
			)
			g.vertex(x1 + p.cos(ang1) * d2, y1 + p.sin(ang1) * d2)
		}
		g.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pely",
	})
}

new p5(sketch)
