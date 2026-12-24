import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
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

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = p.color(colors[Math.floor(v) % n])
		const c2 = p.color(colors[Math.floor(v + 1) % n])
		return p.lerpColor(c1, c2, (v % 1) ** 0.1)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		p.push()
		const s = p.max(p.width, p.height) / SPACE
		p.scale(s)
		p.translate(-SPACE / 2, -SPACE / 2)
		p.noStroke()
		// Flat layers: later shapes always paint over earlier ones
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)

		// Vertical two-color gradient behind everything
		p.beginShape()
		p.fill(getRandomColor(p, colors))
		p.vertex(0, 0)
		p.vertex(SPACE, 0)
		p.fill(getRandomColor(p, colors))
		p.vertex(SPACE, SPACE)
		p.vertex(0, SPACE)
		p.endShape(p.CLOSE)

		const det = p.random(0.005)
		const detCol1 = p.random(0.02)
		const detCol2 = p.random(0.02)
		const sca = 4
		const exp = p.floor(p.random(6))
		const e = sca * exp

		// Stacks of small rotated squares, top and bottom colored from two noise fields,
		// one shape per row
		for (let j = 0; j < SPACE; j += 3 * sca) {
			p.beginShape(p.TRIANGLES)
			for (let i = 0; i < SPACE; i += 3 * sca) {
				const cc = p.floor(p.noise(det * i, det * j) * 30 - 8)
				for (let k = 0; k < cc; k++) {
					getRandomColor(p, colors)
					const xx = i + p.floor(p.random(3)) * sca
					const yy = j + p.floor(p.random(3)) * sca
					const a = p.floor(p.random(8)) * p.HALF_PI * 0.5
					const ca = Math.cos(a)
					const sa = Math.sin(a)
					const at = (x: number, y: number): [number, number] => [
						xx + x * ca - y * sa,
						yy + x * sa + y * ca,
					]
					const top = getColor(
						p.noise(xx * detCol1, yy * detCol1) * colors.length,
					)
					const bottom = getColor(
						p.noise(1000 + xx * detCol2, yy * detCol2) * colors.length,
					)
					const v0 = at(-e, -e)
					const v1 = at(e, -e)
					const v2 = at(e, e)
					const v3 = at(-e, e)
					p.fill(top)
					p.vertex(v0[0], v0[1])
					p.vertex(v1[0], v1[1])
					p.fill(bottom)
					p.vertex(v2[0], v2[1])
					p.fill(top)
					p.vertex(v0[0], v0[1])
					p.fill(bottom)
					p.vertex(v2[0], v2[1])
					p.vertex(v3[0], v3[1])
				}
			}
			p.endShape()
		}
		gl.enable(gl.DEPTH_TEST)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "rotsnoise",
	})
}

new p5(sketch)
