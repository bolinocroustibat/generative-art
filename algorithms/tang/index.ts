import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Port of this sketch's noiseShadowFrag.glsl: a per-pixel alpha scale of 0.01x to 1.01x.
// Processing P2D draws strokes as polygons, so the shader reaches them too.
const NOISE_ALPHA = `(vec4 color, vec2 texCoord) {
	vec2 co = gl_FragCoord.xy * 0.001;
	float r = fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
	color.a = min(1.0, color.a * (0.01 + pow(r, 0.4)));
	return color;
}`

type Segment = { x1: number; y1: number; x2: number; y2: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let fillShader: p5.Shader
	let lineShader: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const hooks = { "vec4 getFinalColor": NOISE_ALPHA }
		fillShader = p.baseColorShader().modify(hooks)
		lineShader = p.baseStrokeShader().modify(hooks)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const useNoise = (): void => {
		p.shader(fillShader)
		p.strokeShader(lineShader)
	}

	// Processing returns low when high <= low; p5 would swap them
	const rand = (low: number, high: number): number =>
		low >= high ? low : p.random(low, high)

	const generate = (): void => {
		p.randomSeed(seed)
		p.background("#F6F2EC")

		// The original is a 960 px square; scale it to the longer side
		const size = p.max(p.width, p.height)
		const unit = size / 960
		p.strokeWeight(unit)

		const ss = rand(p.floor(size / 40), p.random(p.floor(size / 3)))
		const hh = p.sqrt(ss * ss * 0.75)
		const cc = p.floor(size / hh)

		// The WEBGL origin is already the center of the canvas
		p.push()
		p.rotate(p.random(p.TWO_PI))

		useNoise()
		p.noStroke()
		p.fill(0, 20)
		for (let j = 0; j <= cc; j++) {
			const dy = (j % 2) * 0.5
			for (let i = 0; i <= cc; i++) {
				const xx = (i - cc * 0.5 + dy) * ss
				const yy = (j - cc * 0.5) * hh
				p.ellipse(xx, yy, 2 * unit, 2 * unit)
			}
		}
		p.resetShader()

		const chain = (): Segment[] => {
			const x = p.floor(p.random(cc))
			const y = p.floor(p.random(cc))
			const dy = (y % 2) * 0.5
			const x1 = (x - cc * 0.5 + dy) * ss
			const y1 = (y - cc * 0.5) * hh
			const ang = p.radians(p.floor(p.random(3)) * 120 + 30)
			const ddd = p.floor(rand(1, p.floor(cc / 3))) * 2
			const x2 = x1 + p.cos(ang) * hh * ddd
			const y2 = y1 + p.sin(ang) * hh * ddd
			const lines: Segment[] = [{ x1, y1, x2, y2 }]
			const sub = p.floor(p.random(8))
			for (let i = 0; i < sub; i++) {
				lines.push(nextLine(lines[lines.length - 1]))
			}
			return lines
		}

		let ccc = p.floor(cc * p.random(5))
		for (let j = 0; j < ccc; j++) {
			const lines = chain()
			p.noFill()
			p.noStroke()
			let acol = rcol()
			for (const l of lines) {
				let col = rcol()
				while (colors.length > 1 && sameColor(col, acol)) col = rcol()
				p.noStroke()
				// The original stores this faint fill and reads its color back in the rhombus
				p.random(10)
				drawRhombus(l, col)
				useNoise()
				drawAngles(l)
				acol = col
				p.stroke(withAlpha(rcol(), p.random(200)))
				drawLine(l)
				p.resetShader()
			}
		}

		ccc = p.floor(cc * p.random(40))
		for (let j = 0; j < ccc; j++) {
			const lines = chain()
			p.noFill()
			useNoise()
			for (const l of lines) {
				p.stroke(withAlpha(rcol(), p.random(180) * p.random(1)))
				drawLine(l)
			}
			p.resetShader()
		}
		p.pop()
	}

	const geometry = (
		l: Segment,
	): { cx: number; cy: number; h: number; ang: number; des: number } => {
		const cx = (l.x1 + l.x2) * 0.5
		const cy = (l.y1 + l.y2) * 0.5
		const h = p.dist(l.x1, l.y1, l.x2, l.y2) * 0.5
		const ang = p.atan2(l.y2 - l.y1, l.x2 - l.x1)
		const des = p.sqrt(h * h * (4 / 3)) * 0.5
		return { cx, cy, h, ang, des }
	}

	const nextLine = (l: Segment): Segment => {
		const { cx, cy, ang, des } = geometry(l)
		return {
			x1: cx + p.cos(ang + p.HALF_PI) * des,
			y1: cy + p.sin(ang + p.HALF_PI) * des,
			x2: cx + p.cos(ang - p.HALF_PI) * des,
			y2: cy + p.sin(ang - p.HALF_PI) * des,
		}
	}

	const drawLine = (l: Segment): void => {
		p.line(l.x1, l.y1, l.x2, l.y2)
		const { cx, cy, ang, des } = geometry(l)
		p.line(
			cx + p.cos(ang + p.HALF_PI) * des,
			cy + p.sin(ang + p.HALF_PI) * des,
			cx + p.cos(ang - p.HALF_PI) * des,
			cy + p.sin(ang - p.HALF_PI) * des,
		)
	}

	const drawAngles = (l: Segment): void => {
		const h = p.dist(l.x1, l.y1, l.x2, l.y2) * 2
		const ang = p.atan2(l.y2 - l.y1, l.x2 - l.x1)
		const col1 = rcol()
		const col2 = rcol()
		const da = p.PI / 6

		const amp1 = p.random(0.25, 0.4)
		const amp2 = amp1 * p.random(0.2, 0.9)
		const alp1 = p.random(240) * p.random(1)
		const alp2 = p.random(80, 250) * p.random(1)

		arc2(l.x1, l.y1, 0, h * 0.5, ang - da, ang + da, col1, alp1, 0)
		arc2(l.x1, l.y1, h * amp2, h * amp1, ang - da, ang + da, col2, 0, alp2)
		arc2(
			l.x2,
			l.y2,
			0,
			h * 0.5,
			ang - da + p.PI,
			ang + da + p.PI,
			col1,
			alp1,
			0,
		)
		arc2(
			l.x2,
			l.y2,
			h * amp2,
			h * amp1,
			ang - da + p.PI,
			ang + da + p.PI,
			col2,
			0,
			alp2,
		)
	}

	const drawRhombus = (l: Segment, col1: p5.Color): void => {
		const { cx, cy, h, ang, des } = geometry(l)
		const shw = h * 0.8
		const col2 = p.lerpColor(rcol(), col1, 0.6)
		const alp1 = p.random(255)
		const alp2 = p.random(255)
		const alp = 4

		const side = (sign: number, x: number, y: number, out: number): void => {
			const a = ang + sign * p.HALF_PI
			p.fill(0, alp)
			p.vertex(cx + p.cos(a) * des, cy + p.sin(a) * des)
			p.vertex(x, y)
			p.fill(0, 0)
			p.vertex(x + out * p.cos(ang) * shw, y + out * p.sin(ang) * shw)
			p.vertex(cx + p.cos(a) * (des + shw), cy + p.sin(a) * (des + shw))
		}

		useNoise()
		p.beginShape(p.QUADS)
		side(1, l.x1, l.y1, -1)
		side(1, l.x2, l.y2, 1)
		side(-1, l.x1, l.y1, -1)
		side(-1, l.x2, l.y2, 1)
		p.endShape()
		p.resetShader()

		const top = withAlpha(col1, alp1)
		const bottom = withAlpha(col2, alp2)
		const upX = cx + p.cos(ang + p.HALF_PI) * des
		const upY = cy + p.sin(ang + p.HALF_PI) * des
		const downX = cx + p.cos(ang - p.HALF_PI) * des
		const downY = cy + p.sin(ang - p.HALF_PI) * des
		p.beginShape(p.TRIANGLES)
		const triangle = (ax: number, ay: number, bx: number, by: number): void => {
			p.fill(top)
			p.vertex(ax, ay)
			p.vertex(bx, by)
			p.fill(bottom)
			p.vertex(cx, cy)
		}
		triangle(l.x1, l.y1, downX, downY)
		triangle(l.x2, l.y2, downX, downY)
		triangle(upX, upY, l.x1, l.y1)
		triangle(upX, upY, l.x2, l.y2)
		p.endShape()
	}

	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const amp = a2 - a1
		const ma = p.map(amp, 0, p.TWO_PI, 0, 1)
		const cc = p.max(2, p.floor(p.max(r1, r2) * p.PI * ma))
		const da = amp / cc
		const inner = withAlpha(col, alp1)
		const outer = withAlpha(col, alp2)
		p.beginShape(p.QUADS)
		for (let i = 0; i < cc; i++) {
			const ang = a1 + da * i
			p.fill(inner)
			p.vertex(x + p.cos(ang) * r1, y + p.sin(ang) * r1)
			p.vertex(x + p.cos(ang + da) * r1, y + p.sin(ang + da) * r1)
			p.fill(outer)
			p.vertex(x + p.cos(ang + da) * r2, y + p.sin(ang + da) * r2)
			p.vertex(x + p.cos(ang) * r2, y + p.sin(ang) * r2)
		}
		p.endShape()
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
		algorithmName: "tang",
	})
}

new p5(sketch)
