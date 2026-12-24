import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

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

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const withAlpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		for (let i = 0; i < 240; i++) {
			const ind = p.floor(
				p.random(rects.length * p.random(0.5, 1) * p.random(0.2)),
			)
			const r = rects[ind]
			if (p.random(1) < 0.5) {
				const mw = r.w * p.random(0.2, 0.8)
				rects.push({ x: r.x, y: r.y, w: mw, h: r.h })
				rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: r.h })
			} else {
				const mh = r.h * p.random(0.2, 0.8)
				rects.push({ x: r.x, y: r.y, w: r.w, h: mh })
				rects.push({ x: r.x, y: r.y + mh, w: r.w, h: r.h - mh })
			}
			rects.splice(ind, 1)
		}

		p.noStroke()
		for (const r of rects) {
			const ss = p.max(r.w, r.h) * p.random(1, p.random(1, 1.8)) * 0.6
			halo(r.x, r.y, ss, ss * 3, rcol(), 30)
			p.fill(250, 250, 240, 240)
			p.ellipse(r.x, r.y, ss, ss)
			const amp = p.random(0.5, 0.8) * 0.6
			const first = p.random(1) < 0.5 ? r.w : r.h
			const second = first === r.w ? r.h : r.w
			p.fill(withAlpha(rcol(), 250))
			p.ellipse(r.x, r.y, first * amp, first * amp)
			p.fill(withAlpha(rcol(), 250))
			p.ellipse(r.x, r.y, second * amp, second * amp)
			p.fill(withAlpha(rcol(), 250))
			p.ellipse(r.x, r.y, r.w * amp, r.h * amp)
			p.fill(withAlpha(rcol(), 250))
			p.ellipse(r.x, r.y, ss * 0.02 * amp, ss * 0.004 * amp)
		}
		p.pop()
	}

	// ring fading from the inner diameter s1 to transparent at s2
	const halo = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		alpha: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const unit = p.width / 960
		const cc = p.floor(
			p.constrain(p.PI * ((p.max(s1, s2) / unit) * 0.1) ** 2, 2, 2000),
		)
		const inner = withAlpha(col, alpha)
		const outer = withAlpha(col, 0)
		p.beginShape(p.QUAD_STRIP)
		for (let i = 0; i <= cc; i++) {
			const ang = p.map(i, 0, cc, 0, p.TWO_PI)
			p.fill(inner)
			p.vertex(x + p.cos(ang) * r1, y + p.sin(ang) * r1)
			p.fill(outer)
			p.vertex(x + p.cos(ang) * r2, y + p.sin(ang) * r2)
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gaton",
	})
}

new p5(sketch)
