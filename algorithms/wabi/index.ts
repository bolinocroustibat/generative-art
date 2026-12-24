import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas, seen through a
// perspective camera placed in front of the middle of that space
const SPACE = 960
const EYE_Z = SPACE / 2 / Math.tan(Math.PI / 6)

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		rgb = paletteToRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#FF350D")

		const det = p.random(0.01)
		const osc1 =
			p.random(0.05, 0.2) * p.random(0.5, 1) * p.random(p.random(2)) * 100
		let osc2 = osc1
		if (p.random(1) < 0.5) osc2 = p.random(0.5, 2)
		const amp = p.random(300, 800)
		const detCol = p.random(0.01)
		const des = p.random(0.008)

		// Millions of translucent points blended by hand into the pixel buffer
		const d = p.pixelDensity()
		const pw = p.width * d
		const ph = p.height * d
		const s = p.max(p.width, p.height) / SPACE
		const ox = ((p.width - SPACE * s) / 2) * d
		const oy = ((p.height - SPACE * s) / 2) * d
		const k = Math.max(1, Math.round(s * d))
		p.loadPixels()
		const pixels = p.pixels

		// A field of points lifted by a wave and a noise height map
		for (let n = 0; n < 14; n++) {
			const dx = SPACE * p.random(-0.3, 0.3)
			const dy = SPACE * p.random(-0.3, 0.3)
			for (let i = 0; i < 200000; i++) {
				const x = dx + SPACE * p.random(0.3, 0.7)
				let y = dy + SPACE * p.random(0.3, 0.7)
				y += Math.cos(x * 10)
				const dep = p.noise(x * det, y * det)
				const z = Math.max(Math.cos(x * osc1), Math.sin(y * osc2)) * amp * dep
				const c = gradientColor(
					rgb,
					y * detCol * 5 + p.noise(x * des, y * des) * 6,
					0.6,
				)
				const a = p.random(40, 170) / 255
				const depth = EYE_Z - z
				if (depth < EYE_Z * 0.1) continue
				const f = EYE_Z / depth
				const sx = Math.round(
					ox + (SPACE / 2 + (x - SPACE / 2) * f) * s * d - k / 2,
				)
				const sy = Math.round(
					oy + (SPACE / 2 + (y - SPACE / 2) * f) * s * d - k / 2,
				)
				for (let yy = sy; yy < sy + k; yy++) {
					if (yy < 0 || yy >= ph) continue
					for (let xx = sx; xx < sx + k; xx++) {
						if (xx < 0 || xx >= pw) continue
						const idx = (yy * pw + xx) * 4
						pixels[idx] += (c[0] - pixels[idx]) * a
						pixels[idx + 1] += (c[1] - pixels[idx + 1]) * a
						pixels[idx + 2] += (c[2] - pixels[idx + 2]) * a
					}
				}
			}
		}
		p.updatePixels()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "wabi",
	})
}

new p5(sketch)
