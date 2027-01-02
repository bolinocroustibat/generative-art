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

// Moving version of op/op_15: the same black-to-white strips, pushed down by a noise field.
// The noise is sampled along a small circle in noise space, so the strips wave slowly.
// At time 0 it is the still's picture; it loops.
// Each pixel is computed in a fragment shader (p5's noise on the GPU): strip j spans from edge j
// to edge j + 1, edge j lying at ss * j plus the noise offset, and a later strip covers an
// earlier one, as when the strips are drawn in order.

// Radius of the circle the noise travels in one loop, in noise units
const DRIFT = 0.15
// Samples per pixel down each column, to smooth the strip edges
const SUBSAMPLES = 4

const vertexSource = `#version 300 es
in vec2 position;
void main() {
	gl_Position = vec4(position, 0.0, 1.0);
}`

const fragmentSource = `#version 300 es
precision highp float;
precision highp int;
${P5_NOISE_GLSL}
uniform float height;
uniform float ss;
uniform float amp;
uniform float det;
// Noise offsets for x and y (see reducedOffsets), and the drift of the noise point
uniform vec2 des;
uniform vec3 drift;
uniform int jFirst;
uniform int jLast;
out vec4 fragColor;

float edge(float x, int j) {
	float y = ss * float(j);
	float nn = p5Noise(vec3(des.x + x * det, des.y + y * det, 0.0) + drift, 2, 0.5);
	return y + clamp(nn, 0.0, 1.0) * ss * amp;
}

void main() {
	float x = gl_FragCoord.x;
	float y = height - gl_FragCoord.y;
	// Strips that can reach this row: edge j lies between ss * j and ss * (j + amp)
	int j0 = max(jFirst, int(ceil(y / ss - 1.0 - amp)) - 1);
	int j1 = min(jLast, int(floor(y / ss)) + 1);
	float values[${SUBSAMPLES}];
	bool covered[${SUBSAMPLES}];
	for (int s = 0; s < ${SUBSAMPLES}; s++) {
		values[s] = 0.0;
		covered[s] = false;
	}
	float top = edge(x, j0);
	for (int j = j0; j <= j1; j++) {
		float bottom = edge(x, j + 1);
		float span = bottom - top;
		for (int s = 0; s < ${SUBSAMPLES}; s++) {
			float sy = y + (float(s) + 0.5) / ${SUBSAMPLES}.0 - 0.5;
			float t = (sy - top) / span;
			if (t >= 0.0 && t <= 1.0) {
				values[s] = t;
				covered[s] = true;
			}
		}
		top = bottom;
	}
	float sum = 0.0;
	for (int s = 0; s < ${SUBSAMPLES}; s++) sum += covered[s] ? values[s] : 0.0;
	fragColor = vec4(vec3(sum / ${SUBSAMPLES}.0), 1.0);
}`

/**
 * p5's noise with 2 octaves repeats: noise(x + 16, y) = noise(x, y + 1) and noise(x, y + 256) =
 * noise(x, y) while the inputs stay positive. Moving the whole part of a large offset from x into
 * y, then taking y down by multiples of 256, keeps the picture and the float precision.
 */
const reducedOffsets = (des: number): [number, number] => {
	if (des < 512) return [des, des]
	const k = Math.floor(des / 16) - 1
	const x = des - 16 * k
	const y = des + k
	return [x, y - 256 * Math.floor(y / 256) + 256]
}

const sketch = (p: p5) => {
	let seed: number
	let ready = false
	let glCanvas: HTMLCanvasElement
	let gl: WebGL2RenderingContext
	let program: WebGLProgram
	let table: WebGLTexture | null = null
	let ss = 1
	let det = 0
	let des: [number, number] = [0, 0]
	let amp = 1
	let jFirst = 0
	let jLast = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		glCanvas = document.createElement("canvas")
		glCanvas.width = p.width
		glCanvas.height = p.height
		const context = glCanvas.getContext("webgl2")
		if (!context) throw new Error("WebGL2 unavailable")
		gl = context
		program = linkProgram(gl, vertexSource, fragmentSource)
		const quad = gl.createBuffer()
		gl.bindBuffer(gl.ARRAY_BUFFER, quad)
		gl.bufferData(
			gl.ARRAY_BUFFER,
			new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
			gl.STATIC_DRAW,
		)
		const position = gl.getAttribLocation(program, "position")
		gl.enableVertexAttribArray(position)
		gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		table = uploadNoiseTable(gl, noiseTable(seed), table)

		const scale = p.min(p.width, p.height) / 960
		const div = p.floor(p.random(4, p.random(8, 120)))
		ss = p.height / div
		det = p.random(0.01) / scale
		des = reducedOffsets(p.random(10000))
		amp = p.random(1, 8)
		// Strips j from trunc(-amp) to below div + amp: edges up to the last strip's bottom
		jFirst = Math.trunc(-amp)
		jLast = Math.ceil(div + amp) - 1
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		gl.viewport(0, 0, glCanvas.width, glCanvas.height)
		gl.useProgram(program)
		const uniform = (name: string): WebGLUniformLocation | null =>
			gl.getUniformLocation(program, name)
		gl.activeTexture(gl.TEXTURE0)
		gl.bindTexture(gl.TEXTURE_2D, table)
		gl.uniform1i(uniform("uNoiseTable"), 0)
		gl.uniform1f(uniform("height"), p.height)
		gl.uniform1f(uniform("ss"), ss)
		gl.uniform1f(uniform("amp"), amp)
		gl.uniform1f(uniform("det"), det)
		gl.uniform2f(uniform("des"), des[0], des[1])
		gl.uniform3f(
			uniform("drift"),
			DRIFT * Math.sin(phase),
			0,
			DRIFT * (1 - Math.cos(phase)),
		)
		gl.uniform1i(uniform("jFirst"), jFirst)
		gl.uniform1i(uniform("jLast"), jLast)
		gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.drawImage(glCanvas, 0, 0, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "op/op_15_motion",
	})
}

new p5(sketch)
