import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas. WEBGL keeps per-vertex gradients.
const SPACE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		// Flat 2D layering: later shapes always cover earlier ones
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(getRandomColor(p, colors))
	const withAlpha = (c: p5.Color, a: number): p5.Color => {
		const out = p.color(c)
		out.setAlpha(a)
		return out
	}

	// Ring band from diameter s1 to s2 between angles a1 and a2, fading from alp1 to alp2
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
		const cc = p.floor(p.constrain(p.PI * (p.max(s1, s2) * 0.1) ** 2, 2, 720))
		const inner = withAlpha(col, alp1)
		const outer = withAlpha(col, alp2)
		p.noStroke()
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < cc; i++) {
			const ang1 = p.map(i, 0, cc, a1, a2)
			const ang2 = p.map(i + 1, 0, cc, a1, a2)
			const quad: [number, number, p5.Color][] = [
				[x + p.cos(ang1) * r1, y + p.sin(ang1) * r1, inner],
				[x + p.cos(ang2) * r1, y + p.sin(ang2) * r1, inner],
				[x + p.cos(ang2) * r2, y + p.sin(ang2) * r2, outer],
				[x + p.cos(ang1) * r2, y + p.sin(ang1) * r2, outer],
			]
			for (const k of [0, 1, 2, 0, 2, 3]) {
				p.fill(quad[k][2])
				p.vertex(quad[k][0], quad[k][1])
			}
		}
		p.endShape()
	}

	const ring = (x: number, y: number, d: number): void => {
		p.beginShape()
		for (let i = 0; i < 48; i++) {
			const a = (p.TWO_PI * i) / 48
			p.vertex(x + p.cos(a) * d * 0.5, y + p.sin(a) * d * 0.5)
		}
		p.endShape(p.CLOSE)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(240)
		p.translate(-p.width / 2, -p.height / 2)
		const sc = p.max(p.width, p.height) / SPACE
		p.scale(sc)
		const width = p.width / sc
		const height = p.height / sc

		p.noStroke()
		for (let i = 0; i < 9; i++) {
			let x = p.random(width + 40)
			let y = p.random(height + 40)
			const s = p.random(width * 1.6) * p.random(0.5, 1)
			x -= x % 40
			y -= y % 40
			p.fill(rcol())
			p.ellipse(x, y, s, s, 96)
			arc2(x, y, s, s * 1.4, 0, p.TWO_PI, p.color(255), 20, 0)
		}

		p.noStroke()
		for (let i = 0; i < 500; i++) {
			let x = p.random(width + 40)
			let y = p.random(height + 40)
			x -= x % 40
			y -= y % 40
			const s =
				width *
				p.random(0.04, 0.05) *
				0.2 *
				(p.floor(p.random(0, 3)) + 0.5) *
				p.random(0.8, 1) *
				0.4
			p.fill(rcol())
			p.ellipse(x, y, s, s, 96)
			p.fill(rcol())
			p.ellipse(x, y, s * 0.5, s * 0.5)
			p.noFill()
			p.stroke(rcol())
			ring(x, y, s * 0.55)
			p.noStroke()
			p.fill(rcol())
			p.ellipse(x, y, s * 0.02, s * 0.02)
		}

		for (let i = 0; i < 20; i++) {
			let x = p.random(width + 40)
			let y = p.random(height + 40)
			let s = p.random(width * 0.4) * p.random(0.5, 1)
			s -= s % 40
			x -= x % 40
			y -= y % 40
			const rot = p.random(1) < 0.5 ? 0 : p.PI
			p.fill(rcol())
			if (s > 0) p.arc(x, y, s, s, rot, p.PI + rot)
			p.fill(rcol())
			if (s > 0) p.arc(x, y, s * 0.5, s * 0.5, p.PI + rot, p.TWO_PI + rot)
			arc2(x, y, s * 0.2, s * 0.8, p.PI + rot, p.TWO_PI + rot, rcol(), 80, 0)
			arc2(x, y, s, s * 0.6, p.PI + rot, p.TWO_PI + rot, rcol(), 14, 0)
			arc2(x, y, s, s * 1.4, rot, p.TWO_PI + rot, p.color(0), 12, 0)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ositos",
	})
}

new p5(sketch)
