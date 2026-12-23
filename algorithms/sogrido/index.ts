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

type Corner = [number, number]
type Place = (x: number, y: number) => [number, number, number]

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

	// Processing returns low when high <= low; p5 would swap them
	const rand = (low: number, high: number): number =>
		low >= high ? low : p.random(low, high)

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const back = p.lerpColor(p.color(255), rcol(), 0.3)
		p.background(back)

		// Pixel constants of the 960 px original
		const unit = p.width / 960
		const depth = p.height / 960

		p.linePerspective(false)
		const fov = p.PI / 2
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 10, cameraZ * 10)

		p.push()
		p.translate(0, 0, 500 * depth)
		p.rotateX(p.random(p.TWO_PI) * 0.1)
		p.rotateY(p.random(p.TWO_PI) * 0.1)
		p.rotateZ(p.random(p.TWO_PI) * 0.1)

		setDisplace(p.random(100))

		const grid = p.floor(p.random(100, 300))
		const gs = (p.width * 2) / grid
		// The original picks a grid color that is never drawn
		rcol()
		p.noFill()

		const ampDet = p.random(0.003, 0.006) * 0.2
		const ampDes = p.random(1000)

		for (let i = 0; i < grid * 8; i++) {
			setDisplace(p.random(100))

			const xx = Math.trunc(p.random(-1 - grid, grid + 1)) * gs
			const yy = Math.trunc(p.random(-1 - grid, grid + 1)) * gs
			const no = p.noise(
				ampDes + (xx / unit) * ampDet,
				ampDes + (yy / unit) * ampDet,
			)
			const sizeAmp = 40
			const ww = gs * p.floor(1 + sizeAmp * no)
			const hh = gs * p.floor(1 + sizeAmp * no)
			const col = rcol()
			const alp = p.random(40, 80)
			const bb = p.min(ww, hh) * rand(1, p.random(3))

			p.noFill()
			p.noStroke()
			if (p.random(1) < 0.8) p.stroke(withAlpha(col, 50))
			p.rect(xx, yy, ww, hh)
			p.noStroke()

			p.push()
			p.translate(0, 0, -p.random(800) * depth)
			setDisplace(p.random(100))

			p.beginShape(p.QUADS)
			plane(xx, yy, ww, hh, bb, col, alp, (x, y) => [x, y, 0])
			const cc = p.floor(p.random(2, 25))
			for (let j = 0; j < cc; j++) {
				const z = p.map(j, 0, cc - 1, 0, ww)
				// translate(0, 0, z) then rotateZ(HALF_PI)
				plane(xx, yy, ww, hh, bb, col, alp, (x, y) => [-y, x, z])
			}
			p.endShape()
			p.pop()
		}
		p.resetShader()
		p.pop()
	}

	// One gradient quad and four fading shadow quads around the square
	const plane = (
		xx: number,
		yy: number,
		ww: number,
		hh: number,
		bb: number,
		col: p5.Color,
		alp: number,
		place: Place,
	): void => {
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
			place,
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
			place,
		)
		quad(
			[
				[xx, yy],
				[xx, yy + hh],
				[xx - bb, yy + hh + bb],
				[xx - bb, yy - bb],
			],
			fade,
			place,
		)
		quad(
			[
				[xx, yy + hh],
				[xx + ww, yy + hh],
				[xx + ww + bb, yy + hh + bb],
				[xx - bb, yy + hh + bb],
			],
			fade,
			place,
		)
		quad(
			[
				[xx + ww, yy + hh],
				[xx + ww, yy],
				[xx + ww + bb, yy - bb],
				[xx + ww + bb, yy + hh + bb],
			],
			fade,
			place,
		)
	}

	const quad = (corners: Corner[], fills: p5.Color[], place: Place): void => {
		for (let k = 0; k < 4; k++) {
			p.fill(fills[k])
			const [x, y, z] = place(corners[k][0], corners[k][1])
			p.vertex(x, y, z)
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
		algorithmName: "sogrido",
	})
}

new p5(sketch)
