import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Port of noiseShadowFrag.glsl: every pixel gets an alpha boost of 1x to 2x
const NOISE_ALPHA = `(vec4 color, vec2 texCoord) {
	vec2 co = (gl_FragCoord.xy + displace) * 0.001;
	float r = fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
	color.a = min(1.0, color.a * (1.0 + pow(r, 0.8)));
	return color;
}`

// The shader and the per-vertex fades need WEBGL. The sketch keeps the Processing top-left origin
// and the 960 px original, scaled to the short side of the canvas.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let fillNoise: p5.Shader
	let strokeNoise: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		fillNoise = p.baseColorShader().modify({
			uniforms: { "float displace": 0 },
			"vec4 getFinalColor": NOISE_ALPHA,
		})
		strokeNoise = p.baseStrokeShader().modify({
			uniforms: { "float displace": 0 },
			"vec4 getFinalColor": NOISE_ALPHA,
		})
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const setDisplace = (value: number): void => {
		p.shader(fillNoise)
		fillNoise.setUniform("displace", value)
		p.strokeShader(strokeNoise)
		strokeNoise.setUniform("displace", value)
	}

	const generate = (): void => {
		// As in the original, the background is picked before the seed is set
		const back = p.lerpColor(p.color(255), rcol(), 0.3)
		p.background(back)

		p.noiseSeed(seed)
		p.randomSeed(seed)

		const unit = p.min(p.width, p.height) / 960
		const w = p.width / unit
		const h = p.height / unit

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(unit)
		p.strokeWeight(unit)

		setDisplace(p.random(100))

		const grid = 60
		const gs = 960 / grid
		const cols = p.ceil(w / gs)
		const rows = p.ceil(h / gs)
		let gc = rcol()
		while (colors.length > 1 && sameColor(gc, back)) gc = rcol()
		p.noFill()
		const alpDes = p.random(100)
		const alpDet = p.random(0.005, 0.006)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const xx = i * gs
				const yy = j * gs
				p.stroke(
					withAlpha(
						gc,
						120 * p.noise(alpDes + xx * alpDet, alpDes + yy * alpDet) ** 2,
					),
				)
				p.rect(xx, yy, gs, gs)
			}
		}

		const ampDet = p.random(0.003, 0.006) * 0.2
		const ampDes = p.random(1000)

		const count = p.round((grid * 4 * cols * rows) / (grid * grid))
		for (let i = 0; i < count; i++) {
			setDisplace(p.random(100))

			// Processing's int() truncates toward zero
			const xx = Math.trunc(p.random(-1, cols + 1)) * gs
			const yy = Math.trunc(p.random(-1, rows + 1)) * gs
			const no = p.noise(ampDes + xx * ampDet, ampDes + yy * ampDet)
			const sizeAmp = 40
			const ww = gs * p.floor(4 + sizeAmp * no)
			const hh = gs * p.floor(4 + sizeAmp * no)
			const col = rcol()
			const alp = p.random(40, 80)
			const bb = p.min(ww, hh) * p.random(1, p.random(3))

			p.noFill()
			p.noStroke()
			if (p.random(1) < 0.8) p.stroke(withAlpha(col, 50))
			p.rect(xx, yy, ww, hh)
			p.noStroke()

			setDisplace(p.random(100))

			const c1 = rcol()
			const a1 = p.random(80)
			const c2 = rcol()
			const a2 = p.random(80)
			p.beginShape()
			p.fill(withAlpha(c1, a1))
			p.vertex(xx, yy + hh)
			p.vertex(xx, yy)
			p.fill(withAlpha(c2, a2))
			p.vertex(xx + ww, yy)
			p.vertex(xx + ww, yy + hh)
			p.endShape()

			const solid = withAlpha(col, alp)
			const clear = withAlpha(col, 0)
			const shadow = (pts: number[][]): void => {
				p.beginShape()
				p.fill(solid)
				p.vertex(pts[0][0], pts[0][1])
				p.vertex(pts[1][0], pts[1][1])
				p.fill(clear)
				p.vertex(pts[2][0], pts[2][1])
				p.vertex(pts[3][0], pts[3][1])
				p.endShape(p.CLOSE)
			}
			shadow([
				[xx + ww, yy],
				[xx, yy],
				[xx - bb, yy - bb],
				[xx + ww + bb, yy - bb],
			])
			shadow([
				[xx, yy],
				[xx, yy + hh],
				[xx - bb, yy + hh + bb],
				[xx - bb, yy - bb],
			])
			shadow([
				[xx, yy + hh],
				[xx + ww, yy + hh],
				[xx + ww + bb, yy + hh + bb],
				[xx - bb, yy + hh + bb],
			])
			shadow([
				[xx + ww, yy + hh],
				[xx + ww, yy],
				[xx + ww + bb, yy - bb],
				[xx + ww + bb, yy + hh + bb],
			])
			// The original ends with an ellipse filled at alpha 0: invisible, not drawn
		}
		p.resetShader()
		p.pop()
	}

	const withAlpha = (col: p5.Color, alpha: number): p5.Color => {
		const c = p.color(p.red(col), p.green(col), p.blue(col))
		c.setAlpha(alpha)
		return c
	}

	const sameColor = (a: p5.Color, b: p5.Color): boolean =>
		p.red(a) === p.red(b) &&
		p.green(a) === p.green(b) &&
		p.blue(a) === p.blue(b)

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "sogri",
	})
}

new p5(sketch)
