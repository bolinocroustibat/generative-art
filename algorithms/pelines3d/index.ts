import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(9999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// The Processing sketch was 960 x 540: keep its vertical framing
		const unit = p.height / 540

		p.background(0)
		// PeasyCam looked at the origin from 400 pixels away
		p.perspective(p.PI / 3, p.width / p.height, 4 * unit, 40000 * unit)
		p.camera(0, 0, 400 * unit, 0, 0, 0, 0, 1, 0)

		p.push()
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.blendMode(p.ADD)

		const cc = 8
		const ss = (960 * unit) / cc
		const det = p.random(0.001) / unit
		p.translate(-ss * cc * 0.5, -ss * cc * 0.5, -ss * cc * 0.5)
		const des1 = p.random(10000)
		const des2 = p.random(10000)

		p.noFill()
		p.stroke(250, 20, 0, 80)
		const vel = 10 * unit
		const detColor = p.random(0.001) / unit
		for (let i = 0; i < 500; i++) {
			let xx = p.floor(p.random(cc)) * ss
			let yy = p.floor(p.random(cc)) * ss
			let zz = p.floor(p.random(cc)) * ss
			p.beginShape()
			// The first vertex keeps the stroke of the previous line, as in Processing
			p.vertex(xx, yy, zz)
			for (let j = 0; j < 100; j++) {
				const a1 =
					p.noise(des1 + xx * det, des1 + yy * det, des1 + zz * det) * p.TAU * 4
				const a2 =
					p.noise(des2 + xx * det, des2 + yy * det, des2 + zz * det) * p.TAU * 4
				xx += p.cos(a1) * p.cos(a2) * vel
				yy += p.cos(a1) * p.sin(a2) * vel
				zz += p.sin(a1) * vel
				p.stroke(
					getInterpolatedColor(
						p,
						colors,
						p.noise(xx * detColor, yy * detColor, zz * detColor) *
							colors.length *
							2,
					),
				)
				p.vertex(xx, yy, zz)
			}
			p.endShape()
		}
		p.pop()
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
			generate()
		},
		algorithmName: "pelines3d",
	})
}

new p5(sketch)
