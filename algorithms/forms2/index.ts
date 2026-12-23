import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let tex: p5.Graphics | null = null
	// The original is 1333 x 768
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		unit = p.min(p.width, p.height) / 768
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generateTexture()
		generate()
	}

	const rcol = (): p5.Color => {
		return p.color(colors[p.floor(p.random(colors.length))])
	}

	// Blurred dark blobs and fine arcs, added over the picture (grain)
	// The original drew it on a 1024 x 1024 buffer; here it covers the whole canvas
	const generateTexture = (): void => {
		const gra = p.createGraphics(p.width, p.height)
		gra.background(0)
		gra.noStroke()
		for (let i = 0; i < 100; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(20, 400) * p.random(1) * p.random(1) * unit
			gra.fill(p.random(120), p.random(1, 8))
			gra.ellipse(x, y, s, s)
		}
		gra.filter(p.BLUR, 8 * unit)
		gra.noFill()
		for (let i = 0; i < 400; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(8) * p.random(1) * unit
			const a = p.random(p.TWO_PI)
			const an = p.random(p.PI * 0.7)
			gra.strokeWeight(p.random(1.2) * unit)
			gra.stroke(p.random(255), p.random(10, 120))
			gra.arc(x, y, s, s, a, a + an)
		}
		gra.filter(p.BLUR, 0.8 * unit)
		tex = gra
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.blendMode(p.BLEND)
		p.background(rcol())
		for (let i = 0; i < p.floor(p.random(1, 3)); i++) {
			point(
				p.width * p.random(0.4, 0.6),
				p.height * p.random(0.4, 0.6),
				p.random(60, 220) * unit,
				p.floor(p.random(8, 92)),
				0,
			)
		}
		if (tex) {
			p.blendMode(p.ADD)
			p.image(tex, 0, 0, p.width, p.height)
			p.blendMode(p.BLEND)
		}
	}

	const shadowRect = (x: number, y: number, w: number, h: number): void => {
		p.noFill()
		p.stroke(0, 4)
		for (let j = 4; j >= 1; j--) {
			p.strokeWeight(j * unit)
			p.rect(x, y, w, h, unit)
		}
	}

	const point = (
		x: number,
		y: number,
		r: number,
		cc: number,
		lvl: number,
	): void => {
		p.rectMode(p.CENTER)
		for (let i = 0; i < cc; i++) {
			const xx = x + p.randomGaussian() * r
			const yy = y + p.randomGaussian() * r
			let ww = p.random(1, 10) * 0.5
			let hh = ww * p.random(0.5, 1.5)
			ww = r / ww
			hh = r / hh
			const rnd = p.floor(p.random(8))

			if (rnd !== 3 && rnd !== 4) {
				shadowRect(xx, yy, ww, hh)
				p.noStroke()
				p.fill(rcol())
				p.rect(xx, yy, ww, hh, unit)
				p.fill(255, 50)
			}
			if (rnd === 0) {
				const b = p.random(0.05, 0.18)
				const ccc = p.floor(p.random(3, 22))
				const dd = (hh - hh * b) / ccc
				const dy = (hh - hh * b) * 0.5 - dd * 0.4
				const h2 = dd * p.random(0.6, 0.8)
				for (let j = 0; j < ccc; j++) {
					p.rect(xx, yy - dy + dd * j, ww - ww * b, h2)
				}
			} else if (rnd === 1) {
				const b = p.min(ww, hh) * p.random(0.01, 0.1)
				p.beginShape()
				p.vertex(xx - ww / 2, yy - hh / 2)
				p.vertex(xx - ww / 2 + b, yy - hh / 2)
				p.vertex(xx, yy - b)
				p.vertex(xx + ww / 2 - b, yy - hh / 2)
				p.vertex(xx + ww / 2, yy - hh / 2)
				p.vertex(xx + ww / 2, yy - hh / 2 + b)
				p.vertex(xx + b, yy)
				p.vertex(xx + ww / 2, yy + hh / 2 - b)
				p.vertex(xx + ww / 2, yy + hh / 2)
				p.vertex(xx + ww / 2 - b, yy + hh / 2)
				p.vertex(xx, yy + b)
				p.vertex(xx - ww / 2 + b, yy + hh / 2)
				p.vertex(xx - ww / 2, yy + hh / 2)
				p.vertex(xx - ww / 2, yy + hh / 2 - b)
				p.vertex(xx - b, yy)
				p.vertex(xx - ww / 2, yy - hh / 2 + b)
				p.endShape()
			} else if (rnd === 2) {
				p.fill(rcol())
				const s = p.min(ww, hh) * 0.5
				p.ellipse(xx, yy, s, s)
			} else if (rnd === 3) {
				const s = p.min(ww, hh)
				p.noFill()
				p.stroke(0, 4)
				for (let j = 4; j >= 1; j--) {
					p.strokeWeight(j * unit)
					p.ellipse(xx, yy, s, s)
				}
				// The original keeps the shadow stroke on the filled disc
				p.fill(rcol())
				p.ellipse(xx, yy, s, s)
			} else if (rnd === 4) {
				const c = p.floor(p.random(2, 7))
				const dd = ww * 0.5
				const ss = dd * p.random(0.7, 0.9)
				const cr = p.random(1) < 0.2
				const l = p.floor(p.random(3, 7))
				const cl = rcol()
				for (let j = 0; j < c; j++) {
					const px = xx + dd * (j - c / 2)
					p.noFill()
					p.stroke(0, 4)
					for (let k = 4; k >= 1; k--) {
						p.strokeWeight(k * unit)
						poly(px, yy, ss, l, p.PI * 1.5)
					}
					p.noStroke()
					p.fill(cr ? rcol() : cl)
					poly(px, yy, ss, l, p.PI * 1.5)
				}
			}
		}

		const childs = Math.trunc(p.random(1, p.random(1, 20)) - lvl * 5)
		for (let i = 0; i < childs; i++) {
			const ang = p.random(p.TWO_PI)
			const dd = p.random(3, 5)
			const xx = x + p.cos(ang) * r * dd
			const yy = y + p.sin(ang) * r * dd
			point(
				xx,
				yy,
				r * p.random(0.3, 1.1 * p.random(1)),
				p.floor(cc * p.random(0.2, 1.8)),
				lvl + 1,
			)
		}
	}

	const poly = (
		x: number,
		y: number,
		s: number,
		c: number,
		a: number,
	): void => {
		const r = s * 0.5
		const da = p.TWO_PI / c
		p.beginShape()
		for (let i = 0; i < c; i++) {
			const ang = da * i + a
			p.vertex(x + p.cos(ang) * r, y + p.sin(ang) * r)
		}
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "forms2",
	})
}

new p5(sketch)
