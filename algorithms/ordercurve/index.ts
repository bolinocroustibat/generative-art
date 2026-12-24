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
		const getColor = (): p5.Color =>
			getInterpolatedColor(p, colors, p.random(colors.length))

		p.background(getColor())
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(p.max(p.width, p.height) / SPACE)

		const desAng = p.random(1000)
		const detAng = p.random(0.0001, 0.0003) * 10
		const desDes = p.random(1000)
		const detDes = p.random(0.0001, 0.0003)
		const def = (x: number, y: number): [number, number] => {
			const ang = simplexNoise(desAng + x * detAng, desAng + y * detAng)
			const des = simplexNoise(desDes + x * detDes, desDes + y * detDes) * 260
			return [x + Math.cos(ang) * des, y + Math.sin(ang) * des]
		}

		// Each edge bends through two points halfway to its center.
		const edge = (a: [number, number], b: [number, number]): void => {
			const cx = (a[0] + b[0]) * 0.5
			const cy = (a[1] + b[1]) * 0.5
			p.vertex(a[0], a[1])
			if (Math.abs(a[0] - b[0]) > Math.abs(a[1] - b[1])) {
				p.vertex((a[0] + cx) * 0.5, a[1])
				p.vertex((b[0] + cx) * 0.5, b[1])
			} else {
				p.vertex(a[0], (a[1] + cy) * 0.5)
				p.vertex(b[0], (b[1] + cy) * 0.5)
			}
		}

		const cw = p.floor(p.random(12, 20) * 0.9)
		const ch = p.floor(p.random(22, 40) * 0.9)
		const ww = SPACE / cw
		const hh = SPACE / ch
		p.noStroke()
		for (let j = -p.floor(ch * 0.2); j < p.floor(ch * 1.2); j++) {
			for (let i = -p.floor(cw * 0.2); i < p.floor(cw * 1.2); i++) {
				const p1 = def(i * ww, j * hh)
				const p2 = def((i + 1) * ww, j * hh)
				const p3 = def((i + 1) * ww, (j + 1) * hh)
				const p4 = def(i * ww, (j + 1) * hh)
				const col = getColor()
				p.fill(p.red(col), p.green(col), p.blue(col), p.random(255))
				p.beginShape()
				edge(p1, p2)
				edge(p2, p3)
				edge(p3, p4)
				edge(p4, p1)
				p.endShape(p.CLOSE)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ordercurve",
	})
}

new p5(sketch)
