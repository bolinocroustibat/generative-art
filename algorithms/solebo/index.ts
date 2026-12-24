import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Port of noiseShadowFrag.glsl: a per-pixel alpha boost of 1x to 2x.
// Processing P2D draws strokes as polygons, so the shader reaches them too.
const NOISE_ALPHA = `(vec4 color, vec2 texCoord) {
	vec2 co = (gl_FragCoord.xy + displace) * 0.001;
	float r = fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
	color.a = min(1.0, color.a * (1.0 + pow(r, 0.8)));
	return color;
}`

type Corner = [number, number]

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let fillShader: p5.Shader
	let lineShader: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const hooks = {
			uniforms: { "float displace": 0 },
			"vec4 getFinalColor": NOISE_ALPHA,
		}
		fillShader = p.baseColorShader().modify(hooks)
		lineShader = p.baseStrokeShader().modify(hooks)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const setDisplace = (value: number): void => {
		p.shader(fillShader)
		p.strokeShader(lineShader)
		fillShader.setUniform("displace", value)
		lineShader.setUniform("displace", value)
	}

	// Processing returns low when high <= low; p5 would swap them
	const rand = (low: number, high: number): number =>
		low >= high ? low : p.random(low, high)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const back = p.lerpColor(p.color(255), rcol(), 0.3)
		p.background(back)
		p.push()
		// Processing P2D origin is the top-left corner
		p.translate(-p.width / 2, -p.height / 2)
		const unit = p.width / 960
		p.strokeWeight(p.min(p.width, p.height) / 960)

		setDisplace(p.random(100))

		const grid = 60
		const gs = p.width / grid
		const rows = p.ceil(p.height / gs)
		const gc = rcol()
		p.noFill()
		const alpDes = p.random(100)
		const alpDet = p.random(0.005, 0.006)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < grid; i++) {
				const xx = i * gs
				const yy = j * gs
				const n = p.noise(
					alpDes + (xx / unit) * alpDet,
					alpDes + (yy / unit) * alpDet,
				)
				p.stroke(withAlpha(gc, 120 * n * n))
				p.rect(xx, yy, gs, gs)
			}
		}

		for (let i = 0; i < grid; i++) {
			setDisplace(p.random(100))

			const xx = Math.trunc(p.random(-1, grid * 4 + 1)) * gs * 0.25
			const yy = Math.trunc(p.random(-1, rows * 4 + 1)) * gs * 0.25
			const ww = gs * p.floor(rand(1, 30 * p.random(1)))
			const hh = gs * p.floor(rand(1, 30 * p.random(1)))
			const col = rcol()
			const alp = p.random(40, 80) * 1.4
			const bb = p.min(ww, hh) * p.random(1, 3)

			p.noFill()
			p.noStroke()
			if (p.random(1) < 0.8) p.stroke(withAlpha(col, 50))
			p.rect(xx, yy, ww, hh)
			p.noStroke()

			setDisplace(p.random(100))

			p.beginShape(p.QUADS)
			const a = withAlpha(rcol(), p.random(80))
			const b = withAlpha(rcol(), p.random(80))
			quad(
				[
					[xx, yy + hh],
					[xx, yy],
					[xx + ww, yy],
					[xx + ww, yy + hh],
				],
				[a, a, b, b],
			)

			const solid = withAlpha(col, alp)
			const clear = withAlpha(col, 0)
			const fade = [solid, solid, clear, clear]
			quad(
				[
					[xx + ww, yy],
					[xx, yy],
					[xx - bb, yy - bb],
					[xx + ww + bb, yy - bb],
				],
				fade,
			)
			quad(
				[
					[xx, yy],
					[xx, yy + hh],
					[xx - bb, yy + hh + bb],
					[xx - bb, yy - bb],
				],
				fade,
			)
			quad(
				[
					[xx, yy + hh],
					[xx + ww, yy + hh],
					[xx + ww + bb, yy + hh + bb],
					[xx - bb, yy + hh + bb],
				],
				fade,
			)
			quad(
				[
					[xx + ww, yy + hh],
					[xx + ww, yy],
					[xx + ww + bb, yy - bb],
					[xx + ww + bb, yy + hh + bb],
				],
				fade,
			)
			p.endShape()
			// The original ends with an ellipse filled at alpha 0: invisible, not drawn
		}
		p.resetShader()
		p.pop()
	}

	const quad = (corners: Corner[], fills: p5.Color[]): void => {
		for (let k = 0; k < 4; k++) {
			p.fill(fills[k])
			p.vertex(corners[k][0], corners[k][1])
		}
	}

	const withAlpha = (col: p5.Color, alpha: number): p5.Color => {
		const c = p.color(p.red(col), p.green(col), p.blue(col))
		c.setAlpha(alpha)
		return c
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "solebo",
	})
}

new p5(sketch)
