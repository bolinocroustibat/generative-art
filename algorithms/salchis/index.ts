import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Port of noiseShadowFrag.glsl: every pixel keeps a random share of its alpha
const NOISE_ALPHA = `(vec4 color, vec2 texCoord) {
	vec2 co = gl_FragCoord.xy * 0.001;
	float r = fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
	color.a = color.a * (0.001 + pow(r, 0.4));
	return color;
}`

const TEXT = "send nudes"

// The shader needs WEBGL, the letters a 2D canvas: everything but the letters, which the original
// draws last, goes on a WEBGL layer copied onto the 2D canvas. The Saira Thin font is not bundled,
// so the letters use a thin system sans-serif. The 2048 px original is scaled to the short side.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let layer: p5.Graphics | null = null
	let fillNoise: p5.Shader
	let strokeNoise: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const getLayer = (): p5.Graphics => {
		if (!layer || layer.width !== p.width || layer.height !== p.height) {
			layer?.remove()
			layer = p.createGraphics(p.width, p.height, p.WEBGL)
			layer.pixelDensity(2)
			fillNoise = layer.baseColorShader().modify({
				"vec4 getFinalColor": NOISE_ALPHA,
			})
			strokeNoise = layer.baseStrokeShader().modify({
				"vec4 getFinalColor": NOISE_ALPHA,
			})
		}
		return layer
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const unit = p.min(p.width, p.height) / 2048
		const w = p.width / unit
		const h = p.height / unit

		const g = getLayer()
		const gl = g.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		const shaderOn = (): void => {
			g.shader(fillNoise)
			g.strokeShader(strokeNoise)
		}

		g.push()
		g.translate(-p.width / 2, -p.height / 2)
		g.scale(unit)
		g.background("#181818")

		g.noStroke()
		g.fill("#202020")
		shaderOn()
		g.rect(0, 0, w, h)

		g.fill(255, 2)
		for (let j = 0; j <= h; j += 40) {
			for (let i = 0; i <= w; i += 40) {
				g.rect(i - 4, j - 4, 8, 8)
			}
		}
		g.resetShader()

		const path = (points: number[][], dx = 0, dy = 0): void => {
			g.beginShape()
			for (const [x, y] of points) g.vertex(x + dx, y + dy)
			g.endShape()
		}

		g.noFill()
		p.noiseDetail(1, 0.5)
		g.strokeCap(p.SQUARE)
		let det = p.random(0.001, 0.006)
		const worms = p.round((30 * w * h) / (2048 * 2048))
		for (let i = 0; i < worms; i++) {
			let x = p.random(w)
			let y = p.random(h)
			const des = p.random(100)

			const points: number[][] = []
			for (let j = 0; j < 122; j++) {
				const ang = p.noise(des + x * det, des + y * det) * p.TWO_PI * 2
				points.push([x, y])
				x += p.cos(ang) * 4
				y += p.sin(ang) * 4
			}

			g.stroke(0, 8)
			g.strokeWeight(90 * unit)
			shaderOn()
			path(points)
			g.resetShader()

			g.stroke("#FF823A")
			g.strokeWeight(80 * unit)
			path(points)

			shaderOn()
			g.stroke(rcol())
			g.strokeWeight(80 * unit)
			path(points)
			g.resetShader()
		}

		g.strokeCap(p.ROUND)
		det = p.random(0.04, 0.12)
		const hairs = p.round((60 * w * h) / (2048 * 2048))
		for (let i = 0; i < hairs; i++) {
			const ix = p.random(w)
			const iy = p.random(h)
			const des = p.random(1000)

			const walk = (steps: number): number[][] => {
				let x = ix
				let y = iy
				const points: number[][] = []
				for (let j = 0; j < steps; j++) {
					const ang = p.noise(des + x * det, des + y * det) * p.TWO_PI * 2
					points.push([x, y])
					x += p.cos(ang)
					y += p.sin(ang)
				}
				return points
			}

			g.stroke(0, 12)
			g.strokeWeight(2 * unit)
			shaderOn()
			path(walk(16), 3, 3)
			g.resetShader()

			g.stroke("#E6ECF0")
			g.strokeWeight(unit)
			path(walk(14))
		}
		g.pop()

		p.clear()
		p.image(g, 0, 0, p.width, p.height)

		p.push()
		p.scale(unit)
		p.noStroke()
		p.textAlign(p.CENTER, p.CENTER)
		p.textFont("Saira, Helvetica Neue, Helvetica, Arial, sans-serif")
		p.textWeight(100)
		const ss = p.random(180, 320)
		const bw = (w % ss) / 2
		const bh = (h % ss) / 2
		for (let j = bh; j <= h - ss; j += ss) {
			for (let i = bw; i <= w - ss; i += ss) {
				const t = TEXT.charAt(p.floor(p.random(TEXT.length)))
				const s = p.random(ss * 0.2, ss * 0.8)
				const x = i + ss * 0.5
				const y = j + (80 - s) * 0.5 + ss * 0.5
				p.textSize(s)
				p.fill(0, 20)
				p.text(t, x + 8, y + 5)
				p.fill(255)
				p.text(t, x, y)
			}
		}
		p.pop()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "salchis",
	})
}

new p5(sketch)
