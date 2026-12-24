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
	const getColor = (): p5.Color => {
		const v = p.random(colors.length)
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, (v % 1) ** 2)
	}

	// Ring between radii s1 / 2 and s2 / 2 fading from alpha alp1 to alp2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: number,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = p.max(2, p.floor(p.min(360, p.PI * (p.max(s1, s2) * 0.25) ** 2)))
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < cc; i++) {
			const ang1 = (p.TWO_PI * i) / cc
			const ang2 = (p.TWO_PI * (i + 1)) / cc
			const a = [x + p.cos(ang1) * r1, y + p.sin(ang1) * r1]
			const b = [x + p.cos(ang2) * r1, y + p.sin(ang2) * r1]
			const c = [x + p.cos(ang2) * r2, y + p.sin(ang2) * r2]
			const d = [x + p.cos(ang1) * r2, y + p.sin(ang1) * r2]
			for (const [pt, al] of [
				[a, alp1],
				[b, alp1],
				[c, alp2],
				[a, alp1],
				[c, alp2],
				[d, alp2],
			] as [number[], number][]) {
				p.fill(col, al)
				p.vertex(pt[0], pt[1])
			}
		}
		p.endShape()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(p.lerpColor(p.color("#E1E8E0"), getColor(), p.random(0.05)))
		p.translate(-p.width / 2, -p.height / 2)
		const sc = p.max(p.width, p.height) / SPACE
		p.scale(sc)
		const width = p.width / sc
		const height = p.height / sc

		p.noStroke()
		for (let i = 0; i < 4; i++) {
			let xx = p.random(width)
			let yy = p.random(height)
			xx -= xx % 20
			yy -= yy % 20
			const ss = p.random(width) * p.random(0.1, 1)
			p.fill(withAlpha(rcol(), p.random(10, 200)))
			p.ellipse(xx, yy, ss, ss, 96)
			p.noStroke()
			arc2(xx, yy, ss, ss * 0.8, 40, p.random(8, 20), 0)
			arc2(xx, yy, ss, ss * 1.4, 240, p.random(30, 60), 0)
		}

		p.stroke(255, 100)
		p.strokeWeight(1)
		p.beginShape(p.POINTS)
		for (let j = 0; j <= height; j += 10) {
			for (let i = 0; i <= width; i += 10) p.vertex(i, j)
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "neto",
	})
}

new p5(sketch)
