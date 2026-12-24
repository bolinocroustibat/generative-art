import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let post: p5.Shader
	// Stand-in for Processing's millis() at the time generate() ran
	let clock = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		post = createProcessingFilter(p, postSource)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		clock = p.random(500, 3000)
		const time = clock * p.random(0.01)

		p.background(4, 6, 9)
		// PeasyCam looking at the origin from 1200 px on a 960 px tall canvas
		const eye = (1200 * p.height) / 960
		p.perspective(p.PI / 3, p.width / p.height, eye / 10, eye * 10)
		p.camera(0, 0, eye, 0, 0, 0, 0, 1, 0)
		p.lights()

		p.push()
		back()
		p.pop()

		// hint(DISABLE_DEPTH_TEST): the front layer draws over the cylinders
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.clear(gl.DEPTH_BUFFER_BIT)

		const scl = p.random(1, 2)
		const rects = subdivide(
			{ x: 0, y: 0, w: p.width * scl, h: p.height * scl },
			p.floor(p.random(150)),
		)

		const bb = 1
		p.rectMode(p.CENTER)
		p.noiseDetail(2, 0.5)
		for (const r of rects) {
			const xx = r.x
			const yy = r.y
			const ww = r.w - bb
			const hh = r.h - bb
			const tt = time * p.random(0.1)
			p.noStroke()
			p.fill(withAlpha(getColor(time * p.random(0.5)), alphaOf(tt)))
			p.rect(xx, yy, ww, hh)
			p.push()
			p.translate(0, 0, 0.5)
			const clear = p.color(0, 0)
			const dark = p.color(0, 80)
			p.beginShape()
			if (p.random(1) < 0.5) {
				p.fill(clear)
				p.vertex(xx - ww * 0.5, yy - hh * 0.5)
				p.vertex(xx + ww * 0.5, yy - hh * 0.5)
				p.fill(dark)
				p.vertex(xx + ww * 0.5, yy + hh * 0.5)
				p.vertex(xx - ww * 0.5, yy + hh * 0.5)
			} else {
				p.fill(clear)
				p.vertex(xx + ww * 0.5, yy - hh * 0.5)
				p.vertex(xx + ww * 0.5, yy + hh * 0.5)
				p.fill(dark)
				p.vertex(xx - ww * 0.5, yy + hh * 0.5)
				p.vertex(xx - ww * 0.5, yy - hh * 0.5)
			}
			p.endShape()

			const ss = p.min(ww * 0.2, hh * 0.2)
			const vx = time * p.random(-1, 1)
			const vy = time * p.random(-1, 1)
			p.noStroke()
			p.fill(rcol())
			p.translate(
				xx + p.cos(vx) * (ww - ss) * 0.5,
				yy + p.sin(vy) * (hh - ss) * 0.5,
				0.5,
			)
			p.sphere(ss * 0.5, 20, 20)
			for (let j = 0; j < 3; j++) {
				p.stroke(withAlpha(rcol(), p.random(100, 256)))
				p.noFill()
				const s = ss * p.random(1, 3)
				p.ellipse(0, 0, s, s)
			}
			p.pop()
		}

		p.noLights()
		p.resetMatrix()
		applyProcessingFilter(p, post)
	}

	// Splits rectangles into centered grids of dw x dh cells
	const subdivide = (first: Rect, sub: number): Rect[] => {
		const rects: Rect[] = [first]
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const dw = p.floor(p.random(2, p.random(4)))
			const dh = p.floor(p.random(2, p.random(8)))
			const mw = r.w / dw
			const mh = r.h / dh
			for (let dy = 0; dy < dh; dy++) {
				for (let dx = 0; dx < dw; dx++) {
					const ix = dx - dw * 0.5 + 0.5
					const iy = dy - dh * 0.5 + 0.5
					rects.push({ x: r.x + ix * mw, y: r.y + iy * mh, w: mw, h: mh })
				}
			}
			rects.splice(ind, 1)
		}
		return rects
	}

	const back = (): void => {
		const sca = 1.8
		const rects = subdivide(
			{ x: 0, y: 0, w: p.width * sca, h: p.height * sca },
			p.floor(p.random(12)),
		)
		for (const r of rects) {
			p.push()
			p.translate(r.x, r.y)
			cylinder(r.w, r.h)
			p.pop()
		}
	}

	const cylinder = (w: number, h: number): void => {
		const time = clock * 0.01
		const sub = p.floor(p.random(3, 10))
		const div = p.floor(p.random(3, 40))
		let rr = w * 0.5
		const da = p.TWO_PI / div
		const ww = p.dist(p.cos(da) * rr, p.sin(da) * rr, rr, 0)
		rr = p.dist(0, 0, (p.cos(da) * rr + rr) * 0.5, p.sin(da) * rr * 0.5)
		const hh = h / sub
		p.rectMode(p.CENTER)
		const b = p.min(ww, hh) * 0.05
		p.noStroke()
		for (let j = 0; j < sub; j++) {
			let aa = p.noise(time * p.random(0.02) * p.random(1), j) * sub * 2
			const ma = (aa % 1) - 0.5
			const sign = ma < 0 ? -1 : 1
			aa = aa + (p.abs(ma) ** 5 * sign + 0.5)
			aa = p.map(aa, 0, sub, 0, p.TWO_PI * 2)
			const yy = p.map(j, -0.5, sub - 0.5, -h * 0.5, h * 0.5)
			for (let i = 0; i < div; i++) {
				const ang = da * i + aa
				const xx = p.cos(ang) * rr
				const zz = p.sin(ang) * rr
				const tt = time * p.random(0.1)
				p.push()
				p.translate(xx, yy, zz)
				p.rotateY(p.PI * 0.5 - ang)
				p.fill(withAlpha(getColor(time * p.random(0.5)), alphaOf(tt)))
				p.rect(0, 0, ww - b, hh - b)
				// The original picks a fill for a commented-out ellipse
				rcol()
				p.pop()
			}
		}
	}

	const alphaOf = (t: number): number => (p.noise(t) * 220) ** 1.2

	const withAlpha = (col: p5.Color, alpha: number): p5.Color => {
		const c = p.color(p.red(col), p.green(col), p.blue(col))
		c.setAlpha(p.min(alpha, 255))
		return c
	}

	const getColor = (v: number): p5.Color => getInterpolatedColor(p, colors, v)

	const rcol = (): p5.Color => getRandomColor(p, colors)

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "lightlines",
	})
}

new p5(sketch)
