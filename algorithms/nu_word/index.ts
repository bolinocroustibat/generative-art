import p5 from "p5"
import { simplexNoise } from "../../helpers/index.ts"
import type { Rgb } from "../../helpers/paletteGradient.ts"
import { type WordScene, wordSketch } from "./wordField.ts"

// An invented word (see wordField.ts), alone or scattered in copies, as the source of
// iso-bands: rings of the distance to its letters, warped by noise, ripple out to the canvas's
// edges and meet in cells between copies. The rings are filled bands or thin contour lines,
// evenly spaced or widening away from the word, and the letters either keep a color of their
// own or carry on the rings.

const draw = ({
	p,
	context,
	w,
	h,
	field,
	size,
	inks,
}: WordScene): undefined => {
	const lines = p.random(1) < 0.35
	// Above 1 the rings widen away from the word
	const growth = p.random(1) < 0.4 ? p.random(1.3, 1.8) : 1
	const band = size * p.random(0.03, 0.12)
	const lineWidth = band * p.random(0.12, 0.4)
	const warp = band * (p.random(1) < 0.2 ? 0 : p.random(0.3, 3))
	const scale = p.random(0.002, 0.01)
	const ox = p.random(1000)
	const oy = p.random(1000)
	const solid = p.random(1) < 0.5
	const paper = inks[0]
	const letters = inks[1]
	const ringInks = lines ? inks.slice(1) : inks.slice(solid ? 2 : 1)
	const steps = p.floor(p.random(2, ringInks.length + 1))
	const image = context.createImageData(w, h)
	const out = image.data
	for (let y = 0; y < h; y++) {
		for (let x = 0; x < w; x++) {
			const i = y * w + x
			const f = field[i]
			let c: Rgb
			if (solid && f < 0) c = letters
			else {
				const warped = f + warp * simplexNoise(ox + x * scale, oy + y * scale)
				const d = Math.sign(warped) * (Math.abs(warped) / band) ** (1 / growth)
				const k = Math.floor(d)
				const ink = ringInks[((k % steps) + steps) % steps]
				if (!lines) c = ink
				else {
					// Distance to the nearest ring in pixels: ring spacing is the derivative of
					// band * d^growth
					const spacing =
						band * growth * Math.max(Math.abs(d), 1) ** (growth - 1)
					const ring = Math.abs(d - Math.round(d)) * spacing
					c = ring < lineWidth / 2 ? ink : paper
				}
			}
			out[i * 4] = c[0]
			out[i * 4 + 1] = c[1]
			out[i * 4 + 2] = c[2]
			out[i * 4 + 3] = 255
		}
	}
	const layer = document.createElement("canvas")
	layer.width = w
	layer.height = h
	layer.getContext("2d")?.putImageData(image, 0, 0)
	context.drawImage(layer, 0, 0)
}

const sketch = wordSketch("nu_word", draw, ["single", "single", "scatter"])

new p5(sketch)
