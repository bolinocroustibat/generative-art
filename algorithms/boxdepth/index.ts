import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

// The Processing sketch was 640 x 640; the canvas height is 640 units
const DESIGN_SIZE = 640
const CC = 20
const TT = 80
const DET = 0.008
// Stops of the color ramp (the palette's first four colors)
const RAMP_STOPS = [0, 0.2, 0.5, 1]

type Rgb = [number, number, number]

// A noise terrain of boxes under two orbiting point lights, with a soft blur pass.
// The original also rendered a depth pass for the shader; its blur radius was fixed
// at 3, so the depth was never used and the pass is dropped.
const sketch = (p: p5) => {
	let seed: number
	let ramp: Rgb[] = []
	let post: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const colors = await getColorPalette()
		ramp = RAMP_STOPS.map((_, i): Rgb => {
			const c = p.color(colors[i % colors.length])
			return [p.red(c), p.green(c), p.blue(c)]
		})
		post = createProcessingFilter(p, postSource)
		seed = p.floor(p.random(99999999))
	}

	const rampColor = (value: number): p5.Color => {
		const v = p.constrain(value, 0, 1)
		for (let i = 1; i < RAMP_STOPS.length; i++) {
			if (v <= RAMP_STOPS[i]) {
				const t = p.map(v, RAMP_STOPS[i - 1], RAMP_STOPS[i], 0, 1)
				const a = ramp[i - 1]
				const b = ramp[i]
				return p.color(
					a[0] + (b[0] - a[0]) * t,
					a[1] + (b[1] - a[1]) * t,
					a[2] + (b[2] - a[2]) * t,
				)
			}
		}
		const last = ramp[ramp.length - 1]
		return p.color(last[0], last[1], last[2])
	}

	p.draw = (): void => {
		if (p.frameCount % 120 === 0) seed = p.floor(p.random(99999999))
		const unit = p.height / DESIGN_SIZE
		const frame = p.frameCount

		// The original cleared to transparent; the shader output is opaque, so black
		p.background(0)
		p.push()
		p.lights()
		p.pointLight(220, 120, 0, 0.5, p.cos(frame * 0.02 + p.PI) * 500 * unit, 1)
		p.pointLight(0, 120, 220, p.cos(frame * 0.02) * 500 * unit, 1, 1)
		p.noStroke()
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.scale(unit)
		// Processing translated to (width / 2, height * 2 / 3, -200)
		p.translate(0, DESIGN_SIZE / 6, -200)
		const v = 0.05
		p.rotateX(p.cos(frame * 0.00097 * v + p.random(p.PI)) * 0.2 + p.PI * 0.2)
		p.rotateZ(p.random(p.TWO_PI) + frame * 0.007 * v)

		p.translate((-CC / 2) * TT, (-CC / 2) * TT, 0)
		const ani = frame * 0.0012
		for (let j = 0; j < CC; j++) {
			for (let i = 0; i < CC; i++) {
				const x = i * TT
				const y = j * TT
				const noi = p.noise(x * DET + ani, y * DET + ani)
				const h = (0.8 + noi) ** 13.8 * 1.2
				p.fill(rampColor(noi))
				p.push()
				p.translate(x, y, h / 2)
				p.box(TT, TT, h)
				p.pop()
			}
		}
		p.pop()

		applyProcessingFilter(p, post, { time: p.millis() / 1000 })
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(99999999))
		},
		algorithmName: "boxdepth",
	})
}

new p5(sketch)
