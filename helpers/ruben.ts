import type p5 from "p5"

// Construction grid and gradient textures shared by the ruben sketches.
// Everything is drawn in a w x h space.

export type RubenPoint = { x: number; y: number }

// Anchor points: corners, edge halves and quarters, and a few inner landmarks
export const createRubenPoints = (w: number, h: number): RubenPoint[] =>
	[
		[0, 0],
		[1, 0],
		[1, 1],
		[0, 1],
		[0, 0.5],
		[1, 0.5],
		[0.5, 0],
		[0.5, 1],
		[0, 0.25],
		[0, 0.75],
		[1, 0.25],
		[1, 0.75],
		[0.25, 0],
		[0.75, 0],
		[0.25, 1],
		[0.75, 1],
		[0.5, 0.5],
		[0.25, 0.5],
		[0.75, 0.5],
		[0.5, 0.25],
		[0.5, 0.75],
		[0.25, 0.25],
		[0.25, 0.75],
		[0.75, 0.25],
		[0.75, 0.75],
		[0.333, 0.333],
		[0.333, 0.666],
		[0.666, 0.333],
		[0.666, 0.666],
		[0.5, 0.375],
		[0.5, 0.625],
		[0.5, 0.125],
		[0.5, 0.875],
	].map(([x, y]) => ({ x: x * w, y: y * h }))

// Palette color at position v, blending neighbors with an easing exponent
export const rubenColor = (
	p: p5,
	colors: string[],
	value: number,
	exponent: number,
): p5.Color => {
	const n = colors.length
	const v = Math.abs(value) % n
	const c1 = p.color(colors[Math.floor(v) % n])
	const c2 = p.color(colors[Math.floor(v + 1) % n])
	return p.lerpColor(c1, c2, (v % 1) ** exponent)
}

// Diagonals, quarter lines and anchor dots, on a black background in additive mode
export const drawRubenGrid = (
	p: p5,
	points: RubenPoint[],
	w: number,
	h: number,
): void => {
	p.noFill()
	p.stroke(255, 160)
	p.line(0, 0, w, h)
	p.line(0, h, w, 0)
	const div = 4
	p.stroke(255, 60)
	for (let i = 0; i < div; i++) {
		const val = i / div
		const nxt = val + 1 / div
		p.line(w * val, 0, w * val, h)
		p.line(0, h * val, w, h * val)
		p.line(w * nxt, 0, w * val, h)
		p.line(w * nxt, h, w * val, 0)
		p.line(0, h * nxt, w, h * val)
		p.line(w, h * nxt, 0, h * val)
	}
	p.stroke(255, 180)
	p.line(0, 0, w * 0.5, h)
	p.line(w, 0, w * 0.5, h)
	p.line(0, h, w * 0.5, 0)
	p.line(w, h, w * 0.5, 0)
	p.noStroke()
	p.fill(250, 90, 0)
	for (const pt of points) p.ellipse(pt.x, pt.y, 4, 4)
}

type TriangleFill = () => {
	c1: p5.Color
	c2: p5.Color
	alp1: number
	alp2: number
}

// Black texture with gradient triangles between random anchors
const gradientTexture = (
	p: p5,
	points: RubenPoint[],
	w: number,
	h: number,
	count: number,
	pick: TriangleFill,
): p5.Graphics => {
	const g = p.createGraphics(w, h, p.WEBGL)
	g.pixelDensity(1)
	g.noStroke()
	g.background(0)
	g.translate(-w / 2, -h / 2)
	const gl = g.drawingContext as WebGL2RenderingContext
	gl.disable(gl.DEPTH_TEST)
	const anchor = (): RubenPoint =>
		points[Math.floor(p.random(points.length * p.random(1)))]
	for (let i = 0; i < count; i++) {
		const p1 = anchor()
		const p2 = anchor()
		const p3 = anchor()
		const { c1, c2, alp1, alp2 } = pick()
		// Unused draw, kept so the random sequence matches
		p.random(1)
		const a = p.color(c1)
		a.setAlpha(alp1)
		const b = p.color(c2)
		b.setAlpha(alp2)
		g.beginShape(p.TRIANGLES)
		g.fill(a)
		g.vertex(p1.x, p1.y)
		g.fill(b)
		g.vertex(p2.x, p2.y)
		g.vertex(p3.x, p3.y)
		g.endShape()
	}
	return g
}

// Color texture: palette gradients; `wideAlpha` biases alphas upward
export const rubenColorTexture = (
	p: p5,
	colors: string[],
	points: RubenPoint[],
	w: number,
	h: number,
	wideAlpha: boolean,
): p5.Graphics =>
	gradientTexture(p, points, w, h, 50, () => {
		const c1 = rubenColor(p, colors, p.random(colors.length), 0.2)
		const c2 = rubenColor(p, colors, p.random(colors.length), 0.2)
		const alp1 = wideAlpha
			? p.random(255) * p.random(p.random(1), 1)
			: p.random(255) * p.random(1)
		const alp2 = wideAlpha
			? p.random(255) * p.random(p.random(1), 1)
			: p.random(255) * p.random(1)
		return { c1, c2, alp1, alp2 }
	})

// Size texture: black and white gradients
export const rubenSizeTexture = (
	p: p5,
	points: RubenPoint[],
	w: number,
	h: number,
): p5.Graphics =>
	gradientTexture(p, points, w, h, 20, () => {
		const c1 = p.color(255 * p.floor(p.random(2)))
		const c2 = p.color(255 * p.floor(p.random(2)))
		return {
			c1,
			c2,
			alp1: p.random(255) * p.random(1),
			alp2: p.random(255) * p.random(1),
		}
	})
