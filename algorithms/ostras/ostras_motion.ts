import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

// Moving version of ostras: the same packed fans of colour. The notch of each disc's outline
// swings back and forth around it, each disc at its own amplitude and phase, while the colours
// of its sectors stay put. At time 0 it is the still's picture; it loops.

// Drawn in a 960 x 960 space
const BASE = 960

type Rgb = [number, number, number]

// Every sector triangle is stored once: its disc's centre as the position, the corner's angle
// and radius before the outline is applied, and the disc's swing. The vertex shader shapes the
// outline from the swung phase.
const VERTEX_SHADER = `
precision highp float;
attribute vec3 aPosition;
attribute vec4 aVertexColor;
attribute vec2 aPolar;
attribute vec3 aSwing;
uniform mat4 uModelViewMatrix;
uniform mat4 uProjectionMatrix;
uniform float uPhase;
varying vec4 vColor;
void main() {
	float des = aSwing.x + aSwing.y * (sin(uPhase + aSwing.z) - sin(aSwing.z));
	float rr = aPolar.y * pow(max(0.0, (cos(des + aPolar.x) + 1.0) * 0.5), 0.3);
	vec2 pos = aPosition.xy + vec2(cos(aPolar.x), sin(aPolar.x)) * rr;
	gl_Position = uProjectionMatrix * uModelViewMatrix * vec4(pos, 0.0, 1.0);
	vColor = aVertexColor;
}
`

const FRAGMENT_SHADER = `
precision mediump float;
varying vec4 vColor;
void main() {
	gl_FragColor = vColor;
}
`

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: Rgb[] = []
	let post: p5.Shader
	let fanShader: p5.Shader
	let geometry: p5.Geometry | null = null
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL so each vertex keeps its own fill
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		post = createProcessingFilter(p, postSource)
		fanShader = p.createShader(VERTEX_SHADER, FRAGMENT_SHADER)
		colors = await getColorPalette()
		palette = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	// Same as getInterpolatedColor, without p5.Color objects
	const getColor = (value: number): Rgb => {
		const n = palette.length
		const v = Math.abs(value) % n
		const c1 = palette[Math.floor(v) % n]
		const c2 = palette[Math.floor(v + 1) % n]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	type Disc = {
		x: number
		y: number
		r: number
		sub: number
		des: number
		ic1: number
		ic2: number
		dc1: number
		dc2: number
		amp: number
		offset: number
	}

	const build = (): void => {
		p.randomSeed(seed)
		if (geometry) p.freeGeometry(geometry)
		geometry = null
		unit = p.min(p.width, p.height) / BASE
		const W = p.width / unit
		const H = p.height / unit

		// Circles packed without overlap
		const points: [number, number, number][] = []
		const tries = p.round((10000 * W * H) / (BASE * BASE))
		for (let i = 0; i < tries; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const s = BASE * p.random(0.8)
			let add = true
			for (const ant of points) {
				if (p.dist(x, y, ant[0], ant[1]) < (s + ant[2]) * 0.5) {
					add = false
					break
				}
			}
			if (add) points.push([x, y, s])
		}

		const discs: Disc[] = []
		for (const [x, y, s] of points) {
			const r = s * 0.5
			const sub = p.max(4, p.floor(p.PI * r * 0.5))
			const des = p.random(p.TAU)
			const ic1 = p.random(colors.length)
			const ic2 = p.random(colors.length)
			const dc1 = p.random(colors.length) * p.random(0.4, 1)
			const dc2 = p.random(colors.length) * p.random(0.4, 1)
			discs.push({ x, y, r, sub, des, ic1, ic2, dc1, dc2, amp: 0, offset: 0 })
		}
		// Motion only, after all of the still's random calls
		for (const d of discs) {
			d.amp = p.random(0.3, 0.8) * (p.random(1) < 0.5 ? -1 : 1)
			d.offset = p.random(p.TAU)
		}

		geometry = p.buildGeometry(() => {
			p.noStroke()
			p.beginShape(p.TRIANGLES)
			for (const d of discs) {
				const da = p.TAU / d.sub
				p.vertexProperty("aSwing", [d.des, d.amp, d.offset])
				const corner = (ang: number, r: number, c: Rgb): void => {
					p.fill(c[0], c[1], c[2])
					p.vertexProperty("aPolar", [ang, r])
					p.vertex(d.x, d.y, 0)
				}
				for (let j = 0; j < d.sub; j++) {
					const ang = j * da
					corner(ang, d.r, getColor(d.ic1 + j * d.dc1))
					corner(ang + da, d.r, getColor(d.ic1 + (j + 1) * d.dc1))
					corner(0, 0, getColor(d.ic2 + j * d.dc2))
				}
			}
			p.endShape()
		})
	}

	p.draw = (): void => {
		if (!geometry) return
		const gl = p.drawingContext as WebGLRenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.background(0)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(unit)
		p.shader(fanShader)
		fanShader.setUniform("uPhase", loopPhase(p))
		p.noStroke()
		p.model(geometry)
		p.resetShader()
		p.pop()
		applyProcessingFilter(p, post)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "ostras/ostras_motion",
	})
}

new p5(sketch)
