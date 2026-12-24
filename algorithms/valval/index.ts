import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import blurSource from "./blur.frag?raw"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let blur: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		blur = p.createFilterShader(blurSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	const withAlpha = (hex: string, alpha: number): p5.Color => {
		const c = p.color(hex)
		return p.color(p.red(c), p.green(c), p.blue(c), alpha)
	}

	// A grid of faint white lines and pairs of fading light beams snapped to it, then blurred
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getRandomColor(p, colors))
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)

		const size = p.max(p.width, p.height)
		const cc = 29
		const ss = size / cc
		p.strokeWeight(1)
		for (let i = 0; i < cc; i++) {
			const val = (i + 0.5) * ss
			p.stroke(255, p.random(200))
			p.line(0, val, p.width, val)
			p.stroke(255, p.random(200))
			p.line(val, 0, val, p.height)
		}

		p.noStroke()
		for (let i = 0; i < 20; i++) {
			const a1 = p.PI * p.random(1.0, 1.5)
			const a2 = p.PI * p.random(1.5, 2.0)
			const ca = p.lerp(a1, a2, 0.5)
			const col = colors[p.floor(p.random(colors.length))]
			let xx = p.random(p.width)
			let yy = p.random(p.height)
			xx = xx - (xx % ss) + ss * 0.5
			yy = yy - (yy % ss) + ss * 0.5
			const dis = size * p.random(0.2, 0.5)
			p.beginShape(p.TRIANGLES)
			for (const a of [a1, a2]) {
				p.fill(withAlpha(col, 180))
				p.vertex(xx, yy)
				p.fill(withAlpha(col, 0))
				p.vertex(xx + p.cos(a) * dis, yy + p.sin(a) * dis)
				p.fill(withAlpha(col, 20))
				p.vertex(xx + p.cos(ca) * dis, yy + p.sin(ca) * dis)
			}
			p.endShape()
		}
		p.pop()
		gl.enable(gl.DEPTH_TEST)

		const it = p.random(100)
		const dt = p.random(0.01)
		for (let i = 0; i < 4; i++) {
			blur.setUniform("time", it + i * dt)
			const blurAmp = 0.0001 + i * 0.0001
			blur.setUniform("direction", [blurAmp, 0])
			p.filter(blur)
			blur.setUniform("direction", [0, blurAmp])
			p.filter(blur)
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "valval",
	})
}

new p5(sketch)
