import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 600 x 800
const BASE_W = 600
const BASE_H = 800

type Rgb = [number, number, number]

const clamp255 = (v: number): number => Math.min(255, Math.max(0, v))

// Hue, saturation and brightness in [0, 1], like java.awt.Color.RGBtoHSB
const rgbToHsb = ([r, g, b]: Rgb): Rgb => {
	const max = Math.max(r, g, b)
	const min = Math.min(r, g, b)
	const bri = max / 255
	const sat = max === 0 ? 0 : (max - min) / max
	if (sat === 0) return [0, 0, bri]
	const rc = (max - r) / (max - min)
	const gc = (max - g) / (max - min)
	const bc = (max - b) / (max - min)
	let hue: number
	if (r === max) hue = bc - gc
	else if (g === max) hue = 2 + rc - bc
	else hue = 4 + gc - rc
	hue /= 6
	if (hue < 0) hue += 1
	return [hue, sat, bri]
}

// Inputs in [0, 1], like Processing's HSB color()
const hsbToRgb = ([hue, sat, bri]: Rgb): Rgb => {
	const v = bri * 255
	if (sat === 0) return [v, v, v]
	const h6 = (hue - Math.floor(hue)) * 6
	const f = h6 - Math.floor(h6)
	const pp = v * (1 - sat)
	const q = v * (1 - sat * f)
	const t = v * (1 - sat * (1 - f))
	switch (Math.floor(h6)) {
		case 0:
			return [v, t, pp]
		case 1:
			return [q, v, pp]
		case 2:
			return [pp, v, t]
		case 3:
			return [pp, q, v]
		case 4:
			return [t, pp, v]
		default:
			return [v, pp, q]
	}
}

const sketch = (p: p5) => {
	let seed: number
	// This sketch builds its own palette from one random color
	let paleta: Rgb[] = []
	// Scale from sketch units to pixels, and the canvas size in sketch units
	let unit = 1
	let w = BASE_W
	let h = BASE_H

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const oscure = (ori: Rgb, osc: number): Rgb => [
		clamp255(ori[0] + osc),
		clamp255(ori[1] + osc),
		clamp255(ori[2] + osc),
	]

	// colorMode(HSB, 256): hue + 128 clamps at the top of the range like Processing
	const comple = (ori: Rgb): Rgb => {
		const [hu, sa, br] = rgbToHsb(ori)
		return hsbToRgb([Math.min(1, hu + 0.5), sa, br])
	}

	const hueCam = (ori: Rgb, hh: number): Rgb => {
		const [hu, sa, br] = rgbToHsb(ori)
		return hsbToRgb([((hu * 256 + hh + 256) % 256) / 256, sa, br])
	}

	const coloresRand = (): void => {
		paleta = []
		const n = p.floor(p.random(3, 20))
		paleta.push([
			p.floor(p.random(256)),
			p.floor(p.random(256)),
			p.floor(p.random(256)),
		])
		for (let i = 1; i < n; i++) {
			const r = p.floor(p.random(4))
			const prev = paleta[i - 1]
			if (r === 0 || r === 2) paleta.push(oscure(prev, p.random(-50, 50)))
			else if (r === 1) paleta.push(hueCam(prev, p.random(-50, 50)))
			else paleta.push(comple(prev))
		}
	}

	const colrad = (): p5.Color => {
		const c = paleta[p.floor(p.random(paleta.length))]
		return p.color(c[0], c[1], c[2])
	}

	// Star polygon of `cant` points joined every `des` steps, smeared along ang2
	const figura1 = (): void => {
		const col1 = colrad()
		const col2 = colrad()
		const cant = p.floor(p.random(3, 20))
		const ang = p.random(p.TWO_PI)
		const x = p.random(w)
		const y = p.random(h)
		const da = p.TWO_PI / cant
		const tt = p.random(2, 8)
		const lar = w * p.random(0.15, 0.8)
		const des = p.floor(p.random(1, cant))
		p.strokeWeight(p.random(10))
		const cc = p.floor(p.random(1, 50))
		const ang2 = p.random(p.TWO_PI)
		for (let j = 0; j < cc; j++) {
			const col = p.lerpColor(col1, col2, j / cc)
			const desx = p.cos(ang2) * j
			const desy = p.sin(ang2) * j
			p.stroke(col)
			for (let i = 0; i < cant; i++) {
				p.line(
					x + p.cos(ang + da * i) * lar + desx,
					y + p.sin(ang + da * i) * lar + desy,
					x + p.cos(ang + da * (i + des)) * lar + desx,
					y + p.sin(ang + da * (i + des)) * lar + desy,
				)
			}
			p.fill(col)
			for (let i = 0; i < cant; i++) {
				p.ellipse(
					x + p.cos(ang + da * i) * lar + desx,
					y + p.sin(ang + da * i) * lar + desy,
					tt,
					tt,
				)
			}
		}
	}

	// Each pixel brightened by a random amount up to a tenth of its brightness
	const nnoise = (): void => {
		p.loadPixels()
		const px = p.pixels
		for (let i = 0; i < px.length; i += 4) {
			const bri = Math.max(px[i], px[i + 1], px[i + 2])
			const osc = p.random(bri / 10)
			px[i] = clamp255(px[i] + osc)
			px[i + 1] = clamp255(px[i + 1] + osc)
			px[i + 2] = clamp255(px[i + 2] + osc)
		}
		p.updatePixels()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit

		coloresRand()
		p.push()
		p.scale(unit)
		p.background(180)
		for (let i = 0; i < 20; i++) {
			figura1()
		}
		p.pop()
		nnoise()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cosasfeas",
	})
}

new p5(sketch)
