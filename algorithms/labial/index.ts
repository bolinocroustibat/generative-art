import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		p.push()
		// Processing P3D draws this flat at z = 0 with a top-left origin
		p.translate(-p.width / 2, -p.height / 2)

		const rects: Rect[] = [{ x: 0, y: 0, w: p.width, h: p.height }]
		const sub = p.floor(p.random(30))
		for (let j = 0; j < sub; j++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			if (p.random(1) < 0.5) {
				const mw = r.w * p.random(0.4, 0.6)
				rects.push({ x: r.x, y: r.y, w: mw, h: r.h })
				rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: r.h })
			} else {
				const mh = r.h * p.random(0.4, 0.6)
				rects.push({ x: r.x, y: r.y, w: r.w, h: mh })
				rects.push({ x: r.x, y: r.y + mh, w: r.w, h: r.h - mh })
			}
			rects.splice(ind, 1)
		}

		p.noStroke()
		for (const r of rects) {
			if (p.random(1) < 0.4) continue
			p.fill(rcol())
			p.rect(r.x, r.y, r.w, r.h)
			// The original picks a color here that is overwritten before use
			rcol()
			const ss = p.min(r.w, r.h) * 0.2

			p.fill(rcol())
			if (p.random(1) < 0.5) p.rect(r.x, r.y, ss, ss)
			if (p.random(1) < 0.5) p.rect(r.x + r.w - ss, r.y, ss, ss)
			if (p.random(1) < 0.5) p.rect(r.x + r.w - ss, r.y + r.h - ss, ss, ss)
			if (p.random(1) < 0.5) p.rect(r.x, r.y + r.h - ss, ss, ss)

			p.fill(rcol())
			if (p.random(1) < 0.5) {
				p.triangle(r.x, r.y, r.x + ss, r.y, r.x, r.y + ss)
			}
			if (p.random(1) < 0.5) {
				p.triangle(r.x + r.w - ss, r.y, r.x + r.w, r.y + ss, r.x + r.w, r.y)
			}
			if (p.random(1) < 0.5) {
				p.triangle(
					r.x + r.w - ss,
					r.y + r.h,
					r.x + r.w,
					r.y + r.h - ss,
					r.x + r.w,
					r.y + r.h,
				)
			}
			if (p.random(1) < 0.5) {
				p.triangle(r.x + ss, r.y + r.h, r.x, r.y + r.h - ss, r.x, r.y + r.h)
			}
			p.fill(rcol())
			p.rect(r.x + (r.w - ss) * 0.5, r.y + (r.h - ss) * 0.5, ss, ss)
			p.fill(rcol())
			p.ellipse(r.x + r.w * 0.5, r.y + r.h * 0.5, ss * 0.2, ss * 0.2)
		}
		p.pop()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "labial",
	})
}

new p5(sketch)
