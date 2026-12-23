import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Port of noiseShadowFrag.glsl: fills get a per-pixel alpha boost of 1x to 2x
const NOISE_ALPHA = `(vec4 color, vec2 texCoord) {
	vec2 co = (gl_FragCoord.xy + displace) * 0.001;
	float r = fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
	color.a = min(1.0, color.a * (1.0 + pow(r, 0.8)));
	return color;
}`

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let noiseShader: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		noiseShader = p.baseColorShader().modify({
			uniforms: { "float displace": 0 },
			"vec4 getFinalColor": NOISE_ALPHA,
		})
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const setDisplace = (value: number): void => {
		p.shader(noiseShader)
		noiseShader.setUniform("displace", value)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const back = rcol()
		p.background(back)
		p.push()
		// Processing P2D origin is the top-left corner
		p.translate(-p.width / 2, -p.height / 2)
		const unit = p.width / 960
		p.strokeWeight(unit)

		setDisplace(p.random(100))

		const grid = p.floor(960 / 2 ** p.floor(p.random(p.random(7, 8), 9)))
		const gs = p.width / grid
		const rows = p.ceil(p.height / gs)
		// The original picks a grid color that is never drawn
		let gc = rcol()
		while (colors.length > 1 && sameColor(gc, back)) gc = rcol()
		p.noFill()
		p.noStroke()
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < grid; i++) {
				const xx = i * gs
				const yy = j * gs
				p.fill(rcol())
				p.rect(xx, yy, gs, gs)
				if (p.random(1) < 0.08) {
					const sub = 20
					const ss = gs / sub
					const amp = p.random(1) * p.random(0.4, 1)
					for (let l = 0; l < sub; l++) {
						for (let k = 0; k < sub; k++) {
							if (p.random(1) > amp) continue
							p.fill(rcol())
							p.rect(
								xx + k * ss + unit,
								yy + l * ss + unit,
								ss - 2 * unit,
								ss - 2 * unit,
							)
						}
					}
				}
			}
		}

		for (let i = 0; i < grid * 4; i++) {
			setDisplace(p.random(100))

			const xx = p.floor(p.random(-1, grid * 4 + 1)) * gs * 0.25
			const yy = p.floor(p.random(-1, rows * 4 + 1)) * gs * 0.25
			const col = rcol()
			const alp = p.random(40, 80) * 0.8
			p.noFill()
			p.noStroke()
			if (p.random(1) < 0.8) p.stroke(col)
			p.rect(xx, yy, gs, gs)
			p.noStroke()

			if (p.random(1) < 0.08) {
				const sub = 20
				const ss = gs / sub
				p.stroke(255)
				for (let j = 0; j < sub; j++) {
					for (let k = 0; k < sub; k++) {
						p.fill(rcol())
						p.rect(xx + k * ss, yy + j * ss, ss, ss)
					}
				}
				p.noStroke()
			}

			const solid = withAlpha(col, alp)
			const clear = withAlpha(col, 0)
			const shadow = (pts: number[]): void => {
				p.beginShape()
				p.fill(solid)
				p.vertex(xx + gs * pts[0], yy + gs * pts[1])
				p.vertex(xx + gs * pts[2], yy + gs * pts[3])
				p.fill(clear)
				p.vertex(xx + gs * pts[4], yy + gs * pts[5])
				p.vertex(xx + gs * pts[6], yy + gs * pts[7])
				p.endShape(p.CLOSE)
			}
			shadow([1, 0, 0, 0, -0.2, -0.2, 1.2, -0.2])
			shadow([0, 0, 0, 1, -0.2, 1.2, -0.2, -0.2])
			shadow([0, 1, 1, 1, 1.2, 1.2, -0.2, 1.2])
			shadow([1, 1, 1, 0, 1.2, -0.2, 1.2, 1.2])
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

	const rcol = (): p5.Color => getRandomColor(p, colors)

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "lebo",
	})
}

new p5(sketch)
