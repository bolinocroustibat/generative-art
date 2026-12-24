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
		p.noiseSeed(seed)
		p.randomSeed(seed)
		p.blendMode(p.BLEND)
		p.background(0)
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.blendMode(p.ADD)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		for (let i = 0; i < 8000; i++) {
			const ind = p.floor(p.random(rects.length * p.random(0.2, 1)))
			const r = rects[ind]
			if (p.random(1) < 0.5) {
				const mw = r.w * p.random(0.2, 0.8)
				const mh1 = r.h * p.random(0.2, 0.8)
				const mh2 = r.h * p.random(0.2, 0.8)
				if (p.random(1) < 0.8) rects.push({ x: r.x, y: r.y, w: mw, h: mh1 })
				rects.push({ x: r.x, y: r.y + mh1, w: mw, h: r.h - mh1 })
				if (p.random(1) < 0.8)
					rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh2 })
				rects.push({ x: r.x + mw, y: r.y + mh2, w: r.w - mw, h: r.h - mh2 })
			} else {
				const mh = r.h * p.random(0.2, 0.8)
				const mw1 = r.w * p.random(0.2, 0.8)
				const mw2 = r.w * p.random(0.2, 0.8)
				rects.push({ x: r.x, y: r.y, w: mw1, h: mh })
				rects.push({ x: r.x + mw1, y: r.y, w: r.w - mw1, h: mh })
				rects.push({ x: r.x, y: r.y + mh, w: mw2, h: r.h - mh })
				rects.push({ x: r.x + mw2, y: r.y + mh, w: r.w - mw2, h: r.h - mh })
			}
			rects.splice(ind, 1)
		}

		p.noStroke()
		p.beginShape(p.QUADS)
		// a quad fading from the opaque edge (a, b) to the transparent edge (c, d)
		const fade = (
			col: p5.Color,
			alpha: number,
			pts: [number, number, number, number, number, number, number, number],
		): void => {
			p.fill(withAlpha(col, alpha))
			p.vertex(pts[0], pts[1])
			p.vertex(pts[2], pts[3])
			p.fill(withAlpha(col, 0))
			p.vertex(pts[4], pts[5])
			p.vertex(pts[6], pts[7])
		}
		for (const r of rects) {
			if (p.random(1) > 0.8) continue
			// three draws kept so each seed gives the same picture as before
			p.random(-0.1, 0.1)
			p.random(2)
			rcol()
			let col = rcol()
			const { x, y, w, h } = r
			if (p.random(1) < 0.5)
				fade(col, 200, [x, y + h, x, y, x + w * 0.4, y, x + w * 0.4, y + h])
			if (p.random(1) < 0.5)
				fade(col, 200, [
					x + w,
					y + h,
					x + w,
					y,
					x + w * 0.6,
					y,
					x + w * 0.6,
					y + h,
				])
			if (p.random(1) < 0.5)
				fade(col, 200, [x + w, y, x, y, x, y + h * 0.4, x + w, y + h * 0.4])
			if (p.random(1) < 0.5)
				fade(col, 200, [
					x + w,
					y + h,
					x,
					y + h,
					x,
					y + h * 0.6,
					x + w,
					y + h * 0.6,
				])
			col = rcol()
			const alp = 30
			const amp = p.random(20)
			if (p.random(1) < 0.5)
				fade(col, alp, [x, y, x, y + h, x - w * amp, y + h, x - w * amp, y])
			if (p.random(1) < 0.5)
				fade(col, alp, [
					x + w,
					y,
					x + w,
					y + h,
					x + w * (1 + amp),
					y + h,
					x + w * (1 + amp),
					y,
				])
			if (p.random(1) < 0.5)
				fade(col, alp, [x + w, y, x, y, x, y - h * amp, x + w, y - h * amp])
			if (p.random(1) < 0.5)
				fade(col, alp, [
					x + w,
					y + h,
					x,
					y + h,
					x,
					y + h * (1 + amp),
					x + w,
					y + h * (1 + amp),
				])
		}
		p.endShape()
		p.pop()
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "galon",
	})
}

new p5(sketch)
