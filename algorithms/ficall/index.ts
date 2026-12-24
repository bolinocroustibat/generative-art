import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Clouds of noise-displaced points in perspective, drawn in a 960 x 960 space
// scaled to the canvas. Millions of points are splatted into a pixel buffer.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const def = (
		x: number,
		y: number,
		z: number,
		det: number,
	): [number, number, number] => {
		const a = simplexNoise(x * det, y * det, z * det) * p.TAU * 2
		const amp = simplexNoise(z * det, y * det, x * det) * 100
		const ca = Math.cos(a)
		return [
			x + Math.cos(a) * ca * amp,
			y + Math.sin(a) * ca * amp,
			z + Math.sin(a) * amp,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		p.loadPixels()
		const pixels = p.pixels
		const pw = p.width * p.pixelDensity()
		const ph = p.height * p.pixelDensity()
		const unit = Math.max(pw, ph) / 960
		const offX = (pw - 960 * unit) / 2
		const offY = (ph - 960 * unit) / 2
		const dot = Math.max(1, Math.round(0.8 * 1.8 * unit))
		const half = dot / 2

		// Perspective with a field of view of PI / 2.6 from the default eye distance
		const fov = p.PI / 2.6
		const eyeZ = 480 / Math.tan(p.PI / 6)
		const focal = 480 / Math.tan(fov / 2)
		const alpha = 90 / 255
		const d = 0.25

		for (let k = 0; k < 30; k++) {
			const bx = 960 * p.random(-d, d)
			const by = 960 * p.random(-d, d)
			const bz = 960 * p.random(-d, d)
			const s = 40 * p.random(0.4, 1.8)
			const det = p.random(0.01)
			const c = p.color(colors[p.floor(p.random(colors.length))])
			const r = p.red(c)
			const g = p.green(c)
			const b = p.blue(c)
			for (let i = 0; i < 200000; i++) {
				const [x, y, z] = def(
					bx + p.random(-s, s),
					by + p.random(-s, s),
					bz + p.random(-s, s),
					det,
				)
				const depth = eyeZ - z * 1.8
				if (depth < eyeZ / 10) continue
				const f = (focal / depth) * 1.8
				const sx = Math.round((480 + x * f) * unit + offX - half)
				const sy = Math.round((480 + y * f) * unit + offY - half)
				for (let yy = sy; yy < sy + dot; yy++) {
					if (yy < 0 || yy >= ph) continue
					for (let xx = sx; xx < sx + dot; xx++) {
						if (xx < 0 || xx >= pw) continue
						const idx = (yy * pw + xx) * 4
						pixels[idx] += (r - pixels[idx]) * alpha
						pixels[idx + 1] += (g - pixels[idx + 1]) * alpha
						pixels[idx + 2] += (b - pixels[idx + 2]) * alpha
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
		algorithmName: "ficall",
	})
}

new p5(sketch)
