import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 640 x 640
const BASE = 640

// A faint dot grid with right triangles shaded corner to corner and plus-shaped crosses,
// all snapped to the grid, each over a soft shadow. Colors are random blends of two
// palette colors. The original's post shader was commented out, so none is applied.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL interpolates per-vertex fills across the triangles, like Processing's P2D
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color =>
		p.lerpColor(
			p.color(colors[p.floor(p.random(colors.length))]),
			p.color(colors[p.floor(p.random(colors.length))]),
			p.random(1),
		)

	const cross = (
		x: number,
		y: number,
		d: number,
		a: number,
		s: number,
	): void => {
		const r = d * 0.5
		const sep = r * s
		const r2 = p.dist(sep, 0, 0, sep)
		const da = p.TWO_PI / 4
		p.beginShape()
		for (let i = 0; i < 4; i++) {
			const ang = a + da * i
			p.vertex(x + p.cos(ang - p.PI / 4) * r2, y + p.sin(ang - p.PI / 4) * r2)
			const sx = p.cos(ang - p.PI / 2) * sep
			const sy = p.sin(ang - p.PI / 2) * sep
			const xx = x + p.cos(ang) * r
			const yy = y + p.sin(ang) * r
			p.vertex(xx + sx, yy + sy)
			p.vertex(xx - sx, yy - sy)
		}
		p.endShape(p.CLOSE)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE, p.height / BASE)
		const width = p.width / unit
		const height = p.height / unit
		p.background(rcol())
		p.push()
		// Back to Processing's top-left origin
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(unit)

		const ttt = [5, 20, 40, 80]
		const tt = ttt[p.floor(p.random(ttt.length))]
		const b = 2
		const cw = p.floor(width / tt) - b - 1
		const ch = p.floor(height / tt) - b - 1
		const dx = tt * b
		const dy = tt * b
		p.noStroke()
		p.fill(255, 8)
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				p.ellipse(dx + i * tt, dy + j * tt, 3, 3)
			}
		}

		const cc = p.floor(p.random(1, p.random(1, p.random(1, 1000))))
		const pos = p.random(1)
		for (let i = 0; i < cc; i++) {
			const t = p.floor(p.random(1, p.random(1, p.floor(cw / 2))))
			const x = p.floor(p.random(cw - t * 2)) + t
			const y = p.floor(p.random(ch - t * 2)) + t
			const nx = (1 - 2 * p.floor(p.random(2))) * t
			const ny = (1 - 2 * p.floor(p.random(2))) * t
			p.noFill()
			p.stroke(0, 2)
			if (p.random(1) < pos) {
				for (let s = 5; s >= 1; s--) {
					p.strokeWeight(s)
					p.beginShape()
					p.vertex(dx + x * tt, dy + y * tt)
					p.vertex(dx + (x + nx) * tt, dy + y * tt)
					p.vertex(dx + x * tt, dy + (y + ny) * tt)
					p.endShape(p.CLOSE)
				}
				p.beginShape()
				p.fill(rcol())
				p.vertex(dx + x * tt, dy + y * tt)
				p.fill(rcol())
				p.vertex(dx + (x + nx) * tt, dy + y * tt)
				p.fill(rcol())
				p.vertex(dx + x * tt, dy + (y + ny) * tt)
				p.endShape(p.CLOSE)
			} else {
				for (let s = 5; s >= 1; s--) {
					p.strokeWeight(s)
					cross(dx + x * tt, dy + y * tt, tt * t, p.PI / 4, p.random(0.1, 0.3))
				}
				p.fill(rcol())
				cross(dx + x * tt, dy + y * tt, tt * t, p.PI / 4, p.random(0.1, 0.3))
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "triangulitos2015",
	})
}

new p5(sketch)
