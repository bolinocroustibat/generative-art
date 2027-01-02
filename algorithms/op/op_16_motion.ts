import p5 from "p5"
import {
	getCanvasDimensions,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	noiseTable,
	P5_NOISE_GLSL,
	uploadNoiseTable,
} from "../../helpers/p5NoiseShader.ts"

const VERTEX_SHADER = `#version 300 es
void main() {
	// One triangle that covers the screen
	vec2 q = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
	gl_Position = vec4(q * 2.0 - 1.0, 0.0, 1.0);
}
`

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
precision highp int;
uniform float uHeight;
uniform float uDensity;
uniform float uSs;
uniform float uDet;
uniform float uDes;
uniform vec2 uAlong;
uniform ivec2 uCount;
out vec4 outColor;
${P5_NOISE_GLSL}
void main() {
	vec2 pos = vec2(gl_FragCoord.x, uHeight - gl_FragCoord.y) / uDensity;
	ivec2 cell = ivec2(floor(pos / uSs));
	// A dot reaches at most 0.705 of the spacing from its centre: only the four corners of the
	// pixel's cell can cover it. Coverage is counted on 4 x 4 samples in the pixel, so dots
	// smaller than a pixel fade like the canvas draws them.
	vec2 centres[4];
	float radii[4];
	for (int q = 0; q < 4; q++) {
		ivec2 k = cell + ivec2(q & 1, q >> 1);
		vec2 c = vec2(k) * uSs;
		centres[q] = c;
		radii[q] = -1.0;
		if (k.x < 0 || k.y < 0 || k.x > uCount.x || k.y > uCount.y) continue;
		float n = p5Noise(vec3(uDes + c.x * uDet + uAlong.x, uDes + c.y * uDet, uAlong.y), 2, 0.5);
		radii[q] = uSs * 1.41 * n * n * 0.5;
	}
	float cover = 0.0;
	for (int sy = 0; sy < 4; sy++) {
		for (int sx = 0; sx < 4; sx++) {
			vec2 s = pos + (vec2(sx, sy) - 1.5) * 0.25 / uDensity;
			for (int q = 0; q < 4; q++) {
				if (length(s - centres[q]) < radii[q]) {
					cover += 1.0 / 16.0;
					break;
				}
			}
		}
	}
	outColor = vec4(vec3(1.0 - cover), 1.0);
}
`

// Moving version of op/op_16: the same halftone field of black dots on white. The noise that
// sizes the dots is sampled along a small circle that starts at the still's sample, so the dots
// swell and shrink as dark patches drift across the grid and come back. The dots are drawn by a
// fragment shader that reads p5's noise table. At time 0 it is the still's picture; it loops.
const sketch = (p: p5) => {
	let seed: number
	let ss = 5
	let cw = 0
	let ch = 0
	let det = 0
	let des = 0
	let radius = 0
	let program: WebGLProgram | null = null
	let vao: WebGLVertexArrayObject | null = null
	let table: WebGLTexture | null = null

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const scale = p.min(p.width, p.height) / 960
		ss = 5 * scale
		cw = p.floor(p.width / ss)
		ch = p.floor(p.height / ss)

		det = p.random(0.01) / scale
		des = p.random(1000)

		// Motion only: the radius of the noise circle, at most a twentieth of the noise the
		// canvas spans, so a coarse field drifts as gently as a fine one
		radius = Math.min(
			p.random(0.12, 0.18),
			det * p.max(p.width, p.height) * 0.05,
		)

		const gl = p.drawingContext as WebGL2RenderingContext
		if (!program) program = linkProgram(gl, VERTEX_SHADER, FRAGMENT_SHADER)
		if (!vao) vao = gl.createVertexArray()
		table = uploadNoiseTable(gl, noiseTable(seed), table)
	}

	p.draw = (): void => {
		if (!program || !vao) return
		const gl = p.drawingContext as WebGL2RenderingContext
		const phase = loopPhase(p)
		const previousProgram = gl.getParameter(gl.CURRENT_PROGRAM)

		gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
		gl.disable(gl.DEPTH_TEST)
		gl.disable(gl.BLEND)
		gl.useProgram(program)
		const uniform = (name: string): WebGLUniformLocation | null =>
			gl.getUniformLocation(program as WebGLProgram, name)
		gl.uniform1f(uniform("uHeight"), gl.drawingBufferHeight)
		gl.uniform1f(uniform("uDensity"), gl.drawingBufferWidth / p.width)
		gl.uniform1f(uniform("uSs"), ss)
		gl.uniform1f(uniform("uDet"), det)
		gl.uniform1f(uniform("uDes"), des)
		// Along the circle: zero at time 0
		gl.uniform2f(
			uniform("uAlong"),
			Math.sin(phase) * radius,
			(1 - Math.cos(phase)) * radius,
		)
		gl.uniform2i(uniform("uCount"), cw, ch)
		gl.activeTexture(gl.TEXTURE0)
		gl.bindTexture(gl.TEXTURE_2D, table)
		gl.uniform1i(uniform("uNoiseTable"), 0)

		gl.bindVertexArray(vao)
		gl.drawArrays(gl.TRIANGLES, 0, 3)
		gl.bindVertexArray(null)
		gl.bindTexture(gl.TEXTURE_2D, null)
		gl.useProgram(previousProgram)
		gl.enable(gl.DEPTH_TEST)
		gl.enable(gl.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "op/op_16_motion",
	})
}

new p5(sketch)
