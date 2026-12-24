import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }

// Drawn in a 960 x 960 space with the origin top-left, scaled to cover the canvas;
// the subdivided grid spans four times that, so only its top-left corner shows
const SPACE = 960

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

	const rcol = (): p5.Color => getRandomColor(p, colors)

	// Quad with one color on its first edge and another on the opposite edge
	const gradientQuad = (
		xx: number,
		yy: number,
		ww: number,
		hh: number,
		vertical: boolean,
		fill1: () => void,
		fill2: () => void,
	): void => {
		const l = xx - ww * 0.5
		const r = xx + ww * 0.5
		const t = yy - hh * 0.5
		const b = yy + hh * 0.5
		p.beginShape(p.TRIANGLE_STRIP)
		fill1()
		if (vertical) {
			p.vertex(l, t)
			p.vertex(r, t)
			fill2()
			p.vertex(l, b)
			p.vertex(r, b)
		} else {
			p.vertex(r, t)
			p.vertex(r, b)
			fill2()
			p.vertex(l, t)
			p.vertex(l, b)
		}
		p.endShape()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.blendMode(p.BLEND)
		rcol()
		p.background(0)
		p.noStroke()

		const k = p.max(p.width, p.height) / SPACE
		p.push()
		p.translate(-SPACE * k * 0.5, -SPACE * k * 0.5)
		p.scale(k)

		const ss = 40
		const div = Math.trunc((SPACE * 4) / ss)
		const rects: Rect[] = [{ x: 0, y: 0, w: div, h: div }]
		const cc = p.floor(p.random(180, 300))
		for (let i = 0; i < cc; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			if (r.w <= 1 || r.h <= 1) continue
			const w1 = p.floor(p.random(1, r.w))
			const w2 = r.w - w1
			const h1 = p.floor(p.random(1, r.h))
			const h2 = r.h - h1
			rects.push({ x: r.x, y: r.y, w: w1, h: h1 })
			rects.push({ x: r.x + w1, y: r.y, w: w2, h: h1 })
			rects.push({ x: r.x + w1, y: r.y + h1, w: w2, h: h2 })
			rects.push({ x: r.x, y: r.y + h1, w: w1, h: h2 })
			rects.splice(ind, 1)
		}

		for (const r of rects) {
			const ww = r.w * ss
			const hh = r.h * ss
			const xx = r.x * ss + 0.5 + ww * 0.5
			const yy = r.y * ss + 0.5 + hh * 0.5
			const visible = xx - ww * 0.5 < SPACE && yy - hh * 0.5 < SPACE
			rcol()

			const v1 = p.random(1) < 0.5
			const a = rcol()
			const b = rcol()
			if (visible) {
				gradientQuad(
					xx,
					yy,
					ww,
					hh,
					v1,
					() => p.fill(a),
					() => p.fill(b),
				)
			}

			let alp1 = p.random(190) * p.random(1)
			let alp2 = p.random(190) * p.random(1)
			const col = rcol()
			if (p.random(1) < 0.5) alp1 *= 0.1
			else alp2 *= 0.1
			const v2 = p.random(1) < 0.5
			if (visible) {
				const cr = p.red(col)
				const cg = p.green(col)
				const cb = p.blue(col)
				gradientQuad(
					xx,
					yy,
					ww,
					hh,
					v2,
					() => p.fill(cr, cg, cb, alp1),
					() => p.fill(cr, cg, cb, alp2),
				)
			}

			if (p.random(1) < 0.08) continue

			// A grid of light cells subtracted from the gradient
			const cw = p.floor(
				p.random(8, p.random(10, p.random(30, 50) * p.random(1))),
			)
			const w = ww / cw
			const ch = Math.trunc(hh / w)
			const h = hh / ch
			const amp = p.random(0.5, 1.2) * p.random(1, p.random(1, 2)) * 2
			const c1 = p.lerpColor(rcol(), p.color(255), p.random(0.9, 1))
			const r1 = p.red(c1)
			const g1 = p.green(c1)
			const b1 = p.blue(c1)
			p.blendMode(p.SUBTRACT)
			p.beginShape(p.TRIANGLES)
			for (let kk = 0; kk < ch; kk++) {
				for (let l = 0; l < cw; l++) {
					if (p.random(1) < 0.1) continue
					const alpha = p.random(240) * p.random(0.2, 1) * 0.6
					const cx = xx + (l + 0.5) * w - ww * 0.5
					const cy = yy + (kk + 0.5) * h - hh * 0.5
					const hw = (w * amp) / 2
					const hh2 = (h * amp) / 2
					if (cx - hw > SPACE || cy - hh2 > SPACE) continue
					p.fill(r1, g1, b1, alpha)
					p.vertex(cx - hw, cy - hh2)
					p.vertex(cx + hw, cy - hh2)
					p.vertex(cx + hw, cy + hh2)
					p.vertex(cx - hw, cy - hh2)
					p.vertex(cx + hw, cy + hh2)
					p.vertex(cx - hw, cy + hh2)
				}
			}
			p.endShape()
			p.blendMode(p.BLEND)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "plalla",
	})
}

new p5(sketch)
