import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 200
const BASE_W = 800
const BASE_H = 200

type RGB = [number, number, number]

const clamp = (v: number): number => Math.min(255, Math.max(0, v))

// Processing's HSB on a 0-255 scale
const toHsb = ([r, g, b]: RGB): RGB => {
	const max = Math.max(r, g, b)
	const min = Math.min(r, g, b)
	const d = max - min
	let h = 0
	if (d > 0) {
		if (max === r) h = ((g - b) / d + 6) % 6
		else if (max === g) h = (b - r) / d + 2
		else h = (r - g) / d + 4
	}
	return [(h / 6) * 255, max === 0 ? 0 : (d / max) * 255, max]
}

const toRgb = ([h, s, v]: RGB): RGB => {
	const hh = (clamp(h) / 255) * 6
	const ss = clamp(s) / 255
	const vv = clamp(v)
	const i = Math.floor(hh) % 6
	const f = hh - Math.floor(hh)
	const p = vv * (1 - ss)
	const q = vv * (1 - ss * f)
	const t = vv * (1 - ss * (1 - f))
	const table: RGB[] = [
		[vv, t, p],
		[q, vv, p],
		[p, vv, t],
		[p, q, vv],
		[t, p, vv],
		[vv, p, q],
	]
	return table[i]
}

const shift = (c: RGB, index: 0 | 1 | 2, amount: number): RGB => {
	const hsb = toHsb(c)
	hsb[index] += amount
	return toRgb(hsb)
}
const hue = (c: RGB, amount: number): RGB => shift(c, 0, amount)
const sat = (c: RGB, amount: number): RGB => shift(c, 1, amount)
const bri = (c: RGB, amount: number): RGB => shift(c, 2, amount)

// A wide strip: rotated bands of one random color, scattered plus signs, a faint wash,
// and soft cones of stacked discs, with saturation grain over everything.
const sketch = (p: p5) => {
	let seed: number
	let col: RGB = [0, 0, 0]
	let w = BASE_W
	let h = BASE_H

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const fillRgb = (c: RGB, alpha = 255): void => {
		p.fill(c[0], c[1], c[2], alpha)
	}

	const cruz = (
		x: number,
		y: number,
		dim: number,
		hun: number,
		ang: number,
	): void => {
		const r = dim / 2
		const hh = r * hun
		p.push()
		p.translate(x, y)
		p.rotate(ang)
		p.beginShape()
		p.vertex(hh, hh)
		p.vertex(r, hh)
		p.vertex(r, -hh)
		p.vertex(hh, -hh)
		p.vertex(hh, -r)
		p.vertex(-hh, -r)
		p.vertex(-hh, -hh)
		p.vertex(-r, -hh)
		p.vertex(-r, hh)
		p.vertex(-hh, hh)
		p.vertex(-hh, r)
		p.vertex(hh, r)
		p.endShape(p.CLOSE)
		p.pop()
	}

	const cruces = (cant: number, tam: number, def: number): void => {
		for (let i = 0; i < cant; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const tt = tam * p.random(def, 1)
			const st = p.random(0.05, 0.2)
			const ang = p.random(p.TWO_PI)
			const c = bri(sat(col, p.random(10, 30)), p.random(50))
			fillRgb(c, p.random(180, 256))
			cruz(x, y, tt, st, ang)
		}
	}

	const cono = (
		x: number,
		y: number,
		dim: number,
		cant: number,
		ang: number,
		des: number,
		c: RGB,
	): void => {
		const dc = dim / cant
		const r = dim / 2
		for (let i = 0; i < cant; i++) {
			fillRgb(sat(bri(c, p.random(-20, 20)), p.random(10)))
			const tt = dim - dc * i
			const dd = p.map(i, 0, cant, 0, des)
			p.ellipse(x + p.cos(ang) * dd * r, y + p.sin(ang) * dd * r, tt, tt)
		}
	}

	// Saturation grain on every pixel
	const nnois = (noi: number): void => {
		p.loadPixels()
		const px = p.pixels
		for (let i = 0; i < px.length; i += 4) {
			const [r, g, b] = sat([px[i], px[i + 1], px[i + 2]], p.random(-noi, noi))
			px[i] = r
			px[i + 1] = g
			px[i + 2] = b
		}
		p.updatePixels()
	}

	// The original divided integers here, so every line takes the first color
	const degrade = (c1: RGB, _c2: RGB, alp: number): void => {
		p.stroke(c1[0], c1[1], c1[2], 256 * alp)
		for (let i = 0; i < h; i++) p.line(0, i, w, i)
	}

	const lineasFondo = (): void => {
		p.push()
		p.translate(w / 2, h / 2)
		p.rotate(p.random(p.TWO_PI))
		const diag = p.dist(0, 0, w, h)
		let des = -diag / 2
		p.noStroke()
		while (des < diag / 2) {
			fillRgb(bri(col, p.random(-40, 40)))
			const tt = p.random(20, 200)
			p.rect(-diag / 2, des, diag, tt + 1)
			des += tt
		}
		p.pop()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit
		col = [p.random(256), p.random(256), p.random(256)]
		p.push()
		p.scale(unit)
		lineasFondo()
		p.pop()
		nnois(10)
		p.push()
		p.scale(unit)
		// Processing's pushMatrix kept no style, so noStroke from the bands still holds
		p.noStroke()
		cruces(p.floor(p.random(90)), p.random(4, 18), p.random(0.2, 1))
		const c1 = hue(sat(bri(col, -30), p.random(-40, 40)), p.random(-5, 5))
		const c2 = hue(sat(bri(col, -30), p.random(-40, 40)), p.random(-5, 5))
		degrade(c1, c2, p.random(0.1, 0.6))
		p.noStroke()
		const cc = Math.trunc(p.random(-3, 8))
		for (let i = 0; i < cc; i++) {
			cono(
				p.random(w),
				p.random(h),
				p.random(w * 0.03, w * 0.2),
				p.floor(p.random(10, 100)),
				p.random(p.TWO_PI),
				p.random(1),
				col,
			)
		}
		cono(
			w / 2,
			h / 2,
			p.random(w * 0.2, w * 0.6),
			p.floor(p.random(10, 100)),
			p.random(p.TWO_PI),
			p.random(1),
			col,
		)
		p.pop()
		nnois(10)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "papota",
	})
}

new p5(sketch)
