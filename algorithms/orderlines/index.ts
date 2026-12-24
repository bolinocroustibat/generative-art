import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to the canvas.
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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)

		p.background("#08328B")
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(p.max(p.width, p.height) / SPACE)

		const desAng = p.random(1000)
		const detAng = p.random(0.0001, 0.0003) * 10
		const desDes = p.random(1000)
		const detDes = p.random(0.0001, 0.0003)
		const def = (x: number, y: number): [number, number] => {
			const ang = simplexNoise(desAng + x * detAng, desAng + y * detAng)
			const des = simplexNoise(desDes + x * detDes, desDes + y * detDes) * 180
			return [x + Math.cos(ang) * des, y + Math.sin(ang) * des]
		}

		const desCol = p.random(1000)
		const detCol = p.random(0.001)
		p.random(1000)
		p.random(0.001)

		const cw = p.floor(p.random(12, 20) * 1.2)
		const ch = p.floor(p.random(10, 20) * 1.2)
		const ww = SPACE / cw
		const hh = SPACE / ch
		const sub = 40
		p.noStroke()
		// Vertical bars fading out downward, one mesh per bar.
		for (let j = p.floor(ch * 0.2); j < p.floor(ch * 1.2); j++) {
			for (let i = p.floor(cw * -0.2); i < p.floor(cw * 1.2); i++) {
				if (p.random(1) < 0.6) continue
				const dy = p.floor(p.random(3))
				const x1 = i * ww
				const x2 = (i + 1) * ww
				const base = getInterpolatedColor(
					p,
					colors,
					p.noise(desCol + i * ww * detCol, desCol + j * hh * detCol) *
						colors.length *
						3,
				)
				const red = p.red(base)
				const green = p.green(base)
				const blue = p.blue(base)
				p.beginShape(p.TRIANGLES)
				for (let k = 0; k < sub; k++) {
					const y1 = p.map(k, 0, sub, (j - dy) * hh, (j + 1) * hh)
					const y2 = p.map(k + 1, 0, sub, (j - dy) * hh, (j + 1) * hh)
					const c1 = p.color(
						red,
						green,
						blue,
						p.map(k, 0, sub, 1, 0) ** 2 * 255,
					)
					const c2 = p.color(
						red,
						green,
						blue,
						p.map(k + 1, 0, sub, 1, 0) ** 2 * 255,
					)
					const a = def(x1, y1)
					const b = def(x2, y1)
					const c = def(x2, y2)
					const d = def(x1, y2)
					p.fill(c1)
					p.vertex(a[0], a[1])
					p.vertex(b[0], b[1])
					p.fill(c2)
					p.vertex(c[0], c[1])
					p.fill(c1)
					p.vertex(a[0], a[1])
					p.fill(c2)
					p.vertex(c[0], c[1])
					p.vertex(d[0], d[1])
				}
				p.endShape()
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "orderlines",
	})
}

new p5(sketch)
