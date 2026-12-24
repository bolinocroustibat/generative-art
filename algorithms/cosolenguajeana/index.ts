import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 600
const BASE_W = 800
const BASE_H = 600

type RGB = [number, number, number]

const clamp = (v: number, max: number): number => Math.min(Math.max(v, 0), max)

// Processing HSB on a 0-255 scale (colorMode(HSB, 256) clamps each channel)
const toHsb = ([r, g, b]: RGB): RGB => {
	const max = Math.max(r, g, b)
	const min = Math.min(r, g, b)
	const d = max - min
	let hue = 0
	if (d > 0) {
		if (max === r) hue = ((g - b) / d) % 6
		else if (max === g) hue = (b - r) / d + 2
		else hue = (r - g) / d + 4
		hue /= 6
		if (hue < 0) hue += 1
	}
	return [hue * 256, max === 0 ? 0 : (d / max) * 256, max]
}

const fromHsb = ([hh, ss, bb]: RGB): RGB => {
	const hue = (clamp(hh, 256) / 256) * 6
	const s = clamp(ss, 256) / 256
	const v = clamp(bb, 256)
	const i = Math.floor(hue) % 6
	const f = hue - Math.floor(hue)
	const pp = v * (1 - s)
	const q = v * (1 - s * f)
	const t = v * (1 - s * (1 - f))
	const table: RGB[] = [
		[v, t, pp],
		[q, v, pp],
		[pp, v, t],
		[pp, q, v],
		[t, pp, v],
		[v, pp, q],
	]
	return table[i].map((c) => clamp(c, 255)) as RGB
}

const sketch = (p: p5) => {
	let seed: number
	let paleta: RGB[] = []
	// Scale from sketch units to pixels, and the canvas size in sketch units
	let unit = 1
	let w = BASE_W
	let h = BASE_H

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		p.noStroke()
		p.rectMode(p.CENTER)
		seed = p.floor(p.random(999999))
		generate()
	}

	const comple = (c: RGB): RGB => {
		const [hh, ss, bb] = toHsb(c)
		return fromHsb([hh + 128, ss, bb])
	}

	const oscure = (c: RGB, osc: number): RGB =>
		c.map((v) => clamp(v + osc, 255)) as RGB

	const hueCam = (c: RGB, d: number): RGB => {
		const [hh, ss, bb] = toHsb(c)
		return fromHsb([(hh + d + 256) % 256, ss, bb])
	}

	// A random chain of related colors, built in code like the original
	const coloresRand = (): void => {
		paleta = [
			[p.random(256), p.random(256), p.random(256)].map((v) =>
				clamp(Math.floor(v), 255),
			) as RGB,
		]
		const n = p.floor(p.random(3, 20))
		for (let i = 1; i < n; i++) {
			const prev = paleta[i - 1]
			const r = p.floor(p.random(4))
			if (r === 0 || r === 2) paleta.push(oscure(prev, p.random(-50, 50)))
			else if (r === 1) paleta.push(hueCam(prev, p.random(-50, 50)))
			else paleta.push(comple(prev))
		}
	}

	const colrad = (): RGB => paleta[p.floor(p.random(paleta.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit

		p.push()
		p.scale(unit)
		coloresRand()
		p.background(...colrad())
		const tam = Math.floor(BASE_W / p.floor(p.random(5, 50)))
		const cols = Math.ceil(w / tam)
		const rows = Math.ceil(h / tam)
		const ccc = 5
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const a1 = (p.floor(p.random(8)) * p.PI) / 2
				const a2 = a1 + (p.floor(p.random(1, 9)) * p.PI) / 2
				const x = tam / 2 + i * tam
				const y = tam / 2 + j * tam
				const arcs = p.random(1) < 0.9
				const rects = p.random(1) < 0.2
				p.random(1) // the original's unused "soles" roll
				for (let k = ccc; k > 1; k--) {
					const d = (tam / ccc) * k
					p.fill(...colrad())
					if (rects) p.rect(x, y, d, d)
					else {
						p.ellipse(x, y, d, d)
						if (arcs) {
							p.fill(...colrad())
							p.arc(x, y, d, d, a1, a2)
						}
					}
				}
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cosolenguajeana",
	})
}

new p5(sketch)
