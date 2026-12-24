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
		// WEBGL for per-vertex gradients and the subtractive blend
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const withAlpha = (color: p5.Color, alpha: number): p5.Color => {
		return p.color(p.red(color), p.green(color), p.blue(color), alpha)
	}

	// Quad with one color on its first two corners and another on the last two
	const gradientQuad = (
		xx: number,
		yy: number,
		ww: number,
		hh: number,
		vertical: boolean,
		c1: p5.Color,
		c2: p5.Color,
	): void => {
		const x1 = xx - ww * 0.5
		const x2 = xx + ww * 0.5
		const y1 = yy - hh * 0.5
		const y2 = yy + hh * 0.5
		p.beginShape()
		p.fill(c1)
		if (vertical) {
			p.vertex(x1, y1)
			p.vertex(x2, y1)
			p.fill(c2)
			p.vertex(x2, y2)
			p.vertex(x1, y2)
		} else {
			p.vertex(x2, y1)
			p.vertex(x2, y2)
			p.fill(c2)
			p.vertex(x1, y2)
			p.vertex(x1, y1)
		}
		p.endShape(p.CLOSE)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.blendMode(p.BLEND)
		rcol()
		p.background(0)
		p.noStroke()
		p.rectMode(p.CENTER)

		// Drawn in a 960 px space (along the short side), scaled to the canvas
		const unit = p.min(p.width, p.height) / 960
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(unit)
		const width = p.width / unit

		const ss = 40
		const div = p.floor((width * 4) / ss)
		const rects: Rect[] = [{ x: 0, y: 0, w: div, h: div }]

		const cc = p.floor(p.random(180, 300) * 0.6)
		for (let i = 0; i < cc; i++) {
			const ind = p.floor(p.random(rects.length) * p.random(1))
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
			rcol()

			const vertical = p.random(1) < 0.5
			const g1 = p.color(rcol())
			const g2 = p.color(rcol())
			gradientQuad(xx, yy, ww, hh, vertical, g1, g2)

			let alp1 = p.random(190) * p.random(1)
			let alp2 = p.random(190) * p.random(1)
			const col = p.color(rcol())
			if (p.random(1) < 0.5) alp1 *= 0.1
			else alp2 *= 0.1
			gradientQuad(
				xx,
				yy,
				ww,
				hh,
				p.random(1) < 0.5,
				withAlpha(col, alp1),
				withAlpha(col, alp2),
			)

			if (p.random(1) < 0.08) continue

			p.blendMode(p.SUBTRACT)
			const cw = p.floor(
				p.random(2, p.random(10, p.random(10, 36) * p.random(1))),
			)
			const w = ww / cw
			const ch = p.floor(hh / w)
			const h = hh / ch
			const amp = p.random(0.5, 1.2) * p.random(1, p.random(1, 2)) * 2
			const c1 = p.lerpColor(p.color(rcol()), p.color(255), p.random(0.9, 1))
			for (let k = 0; k < ch; k++) {
				for (let l = 0; l < cw; l++) {
					if (p.random(1) < 0.1) continue
					p.fill(withAlpha(c1, p.random(240) * p.random(0.2, 1) * 0.6))
					p.rect(
						xx + (l + 0.5) * w - ww * 0.5,
						yy + (k + 0.5) * h - hh * 0.5,
						w * amp,
						h * amp,
					)
				}
			}
			p.blendMode(p.BLEND)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "plata",
	})
}

new p5(sketch)
