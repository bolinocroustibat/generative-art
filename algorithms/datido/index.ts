import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Radial petals whose points are pushed twice through a noise field, each
// slice fading from transparent to a random color.
// Drawn in a 960 x 960 space, scaled and centered on the canvas.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)

		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		// Every slice is drawn over the previous ones, whatever its depth.
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(250)

		const k = p.min(p.width, p.height) / 960
		p.push()
		p.translate(-480 * k, -480 * k)
		p.scale(k)

		const rgb = colors.map((c) => {
			const col = p.color(c)
			return [p.red(col), p.green(col), p.blue(col)]
		})
		const cx = 480
		const cy = 480
		const res = 56
		const da = p.TWO_PI / res
		const s = 960 * 0.7
		const amp = 0.8
		p.noStroke()
		const det = p.random(0.0008)
		const aa = p.random(380)

		for (let i = 0; i < res; i++) {
			const v2 = i / res
			const a1 = da * i
			const a2 = da * (i + amp)
			let pwr = p.floor(p.random(1, 10))
			if (p.random(1) < 0.5) pwr = 1 / pwr
			p.beginShape(p.TRIANGLE_STRIP)
			for (let j = 0; j < 800; j++) {
				const v1 = j / 800
				const s1 = s * v1 ** pwr
				const dm = p.PI * v2
				const [r, g, b] = rgb[p.floor(p.random(rgb.length))]
				let p1 = def(
					cx + p.cos(a1 + dm) * s1,
					cy + p.sin(a1 + dm) * s1,
					0,
					det,
					aa,
				)
				let p2 = def(
					cx + p.cos(a2 + dm) * s1,
					cy + p.sin(a2 + dm) * s1,
					0,
					det,
					aa,
				)
				p1 = def(p1[0], p1[1], p1[2], det, aa)
				p2 = def(p2[0], p2[1], p2[2], det, aa)
				p.fill(r, g, b, 0)
				p.vertex(p1[0], p1[1], p1[2])
				p.fill(r, g, b)
				p.vertex(p2[0], p2[1], p2[2])
			}
			p.endShape()
		}
		p.pop()
		gl.enable(gl.DEPTH_TEST)
	}

	// Displaces a point along noise-driven angles; y moves by the full amplitude.
	const def = (
		x: number,
		y: number,
		z: number,
		det: number,
		amp: number,
	): [number, number, number] => {
		const a1 =
			simplexNoise(x * det, y * det, z * det + seed * 0.02) * p.TWO_PI * 2
		const a2 =
			simplexNoise(x * det, y * det + seed * 0.02, z * det) * p.TWO_PI * 2
		const a = simplexNoise(z * det, y * det, x * det + seed * 0.02) * amp
		return [
			x + p.cos(a1) * p.cos(a2) * a,
			y + p.sin(a1) * p.cos(a2) * amp,
			z + p.sin(a2) * a,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "datido",
	})
}

new p5(sketch)
