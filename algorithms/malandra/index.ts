import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled and centered on the canvas.
const SPACE = 960

type Rect = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for per-vertex colors; the origin is moved back to the top-left
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (alpha = 255): p5.Color => {
		const c = p.color(getRandomColor(p, colors))
		c.setAlpha(alpha)
		return c
	}

	const withAlpha = (c: p5.Color, alpha: number): p5.Color => {
		const out = p.color(c.toString())
		out.setAlpha(alpha)
		return out
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)
		p.push()
		const k = p.min(p.width, p.height) / SPACE
		p.translate(-(SPACE * k) / 2, -(SPACE * k) / 2)
		p.scale(k)
		p.stroke(0)
		p.strokeWeight(1)

		const rects: Rect[] = [{ x: 10, y: 10, w: SPACE - 20, h: SPACE - 20 }]

		for (let i = 0; i < 90; i++) {
			const ss = 2 ** p.floor(p.random(1, 9))
			let xx = p.random(SPACE)
			let yy = p.random(SPACE)
			xx -= xx % ss
			yy -= yy % ss
			p.fill(rcol())
			p.rect(xx, yy, ss, ss)
		}

		for (let i = 0; i < 60; i++) {
			const ind = p.floor(p.random(rects.length * p.random(0.6, 0.8)))
			const r = rects[ind]
			const nw = r.w * p.lerp(p.random(0.2, 0.8), 0.5, p.random(1))
			const nh = r.h * p.lerp(p.random(0.2, 0.8), 0.5, p.random(1))
			rects.push({ x: r.x, y: r.y, w: nw, h: nh })
			rects.push({ x: r.x + nw, y: r.y, w: r.w - nw, h: nh })
			rects.push({ x: r.x + nw, y: r.y + nh, w: r.w - nw, h: r.h - nh })
			rects.push({ x: r.x, y: r.y + nh, w: nw, h: r.h - nh })
			rects.splice(ind, 1)
		}

		p.noStroke()
		for (const r of rects) {
			for (let j = 0; j < 10; j++) {
				const ww = r.w * 0.5
				const hh = r.h * 0.5
				const cx = r.x + ww
				const cy = r.y + hh
				const dis = p.floor(p.random(2, 8))
				const col = rcol()
				let dx = -1
				const dy = -1
				if (p.random(1) < 0.5) dx = 1
				const mirH = p.random(1) < 0.5 ? -1 : 1
				const mirV = p.random(1) < 0.5 ? -1 : 1

				// Shadow fading out along a diagonal
				p.beginShape()
				p.fill(withAlpha(col, p.random(180)))
				p.vertex(cx - ww * dx * mirH, cy - hh * dy * mirV)
				p.vertex(cx + ww * dx * mirH, cy + hh * dy * mirV)
				p.fill(withAlpha(col, 0))
				p.vertex(
					cx + ww * dx * mirH + ww * dis * mirH,
					cy + hh * dy * mirV + hh * dis * mirV,
				)
				p.vertex(
					cx - ww * dx * mirH + ww * dis * mirH,
					cy - hh * dy * mirV + hh * dis * mirV,
				)
				p.endShape(p.CLOSE)
			}

			p.beginShape()
			if (p.random(1) < 0.5) {
				p.fill(rcol(220))
				p.vertex(r.x, r.y)
				p.vertex(r.x + r.w, r.y)
				p.fill(rcol())
				p.vertex(r.x + r.w, r.y + r.h)
				p.vertex(r.x, r.y + r.h)
			} else {
				p.fill(rcol())
				p.vertex(r.x + r.w, r.y)
				p.vertex(r.x + r.w, r.y + r.h)
				p.fill(rcol(220))
				p.vertex(r.x, r.y + r.h)
				p.vertex(r.x, r.y)
			}
			p.endShape()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "malandra",
	})
}

new p5(sketch)
