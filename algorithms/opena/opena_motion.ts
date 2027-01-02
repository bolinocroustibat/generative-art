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

// Moving version of opena: the same black and white stripes bent by layered noise and pulled
// toward the center. The four noise fields of the warp are sampled along small circles, so the
// stripes slowly fold and unfold. Each frame a first pass warps every grid point on the GPU into
// a float texture; a second pass draws the strips, each filled then outlined, in order, from
// that texture. At time 0 it is the still's picture; it loops.

// Drawn in a 960 x 960 space, scaled and centered on the canvas
const SPACE = 960
// Rows of each strip: y from -100 to SPACE + 100, every 2 units
const ROW_START = -100
const ROW_STEP = 2
const ROWS = 580
// Strips past each side of the square
const MARGIN = 20
// Radii of the circles the noise fields follow, in noise units: the angle fields turn the push
// three times around, so they move less
const ANGLE_FLOW = 0.012
const PUSH_FLOW = 0.06

// Vertices of one strip: its fill (two triangles per row), then its outline (three segments per
// row, six vertices each)
const FILL_VERTICES = (ROWS - 1) * 6
const STRIP_VERTICES = FILL_VERTICES + (ROWS - 1) * 3 * 6

const QUAD_VERTEX = `#version 300 es
void main() {
	vec2 corner = vec2(float(gl_VertexID & 1), float(gl_VertexID >> 1)) * 4.0 - 1.0;
	gl_Position = vec4(corner, 0.0, 1.0);
}`

// One fragment per grid point: its warped position
const WARP_FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform float uStripWidth;
uniform vec4 uDetail;
uniform vec3 uFlowAngle;
uniform vec3 uFlowPush;
out vec4 outColor;
${P5_NOISE_GLSL}
const float TAU = 6.283185307179586;
void main() {
	ivec2 cell = ivec2(gl_FragCoord.xy);
	vec2 p = vec2(float(cell.x - ${MARGIN}) * uStripWidth, float(${ROW_START} + cell.y * ${ROW_STEP}));
	float ang = p5Noise(vec3(p * uDetail.x, 0.0) + uFlowAngle, 4, 0.5) * TAU * 3.0;
	float des = clamp((p5Noise(vec3(p * uDetail.y, 0.0) + uFlowPush, 4, 0.5) - 0.6) * 4.0, 0.0, 1.0) * 40.0;
	p += vec2(cos(ang), sin(ang)) * des;
	ang = p5Noise(vec3(p * uDetail.z, 0.0) + uFlowAngle, 4, 0.5) * TAU * 3.0;
	des = clamp((p5Noise(vec3(p * uDetail.w, 0.0) + uFlowPush, 4, 0.5) - 0.2) * 3.0, 0.0, 1.0) * 160.0;
	p += vec2(cos(ang), sin(ang)) * des;
	vec2 toCenter = vec2(${SPACE * 0.5}.0) - p;
	float dd = length(toCenter) * 220.0 / ${SPACE}.0;
	float aa = atan(toCenter.y, toCenter.x);
	p += vec2(cos(aa), sin(aa)) * dd;
	outColor = vec4(p, 0.0, 1.0);
}`

// Each strip, in order: its fill, black or white, then its outline in black (both sides and
// every rung but the last), as thin quads
const STRIP_VERTEX = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D uWarp;
uniform vec2 uSize;
uniform float uScale;
flat out float vGray;
vec2 warped(int col, int row) {
	return texelFetch(uWarp, ivec2(col, row), 0).xy;
}
vec2 toClip(vec2 p) {
	vec2 s = uSize * 0.5 + (p - ${SPACE * 0.5}.0) * uScale;
	return vec2(s.x / uSize.x * 2.0 - 1.0, 1.0 - s.y / uSize.y * 2.0);
}
void main() {
	int strip = gl_VertexID / ${STRIP_VERTICES};
	int k = gl_VertexID - strip * ${STRIP_VERTICES};
	if (k < ${FILL_VERTICES}) {
		int row = k / 6;
		int c = k - row * 6;
		// Triangles (a0, b0, a1) and (b0, a1, b1)
		int dc = (c == 1 || c == 3 || c == 5) ? 1 : 0;
		int dr = (c == 2 || c == 4 || c == 5) ? 1 : 0;
		vec2 p = warped(strip + dc, row + dr);
		vGray = float((strip - ${MARGIN} + 200) % 2);
		gl_Position = vec4(toClip(p), 0.0, 1.0);
		return;
	}
	k -= ${FILL_VERTICES};
	int seg = k / 6;
	int c = k - seg * 6;
	int kind = seg / ${ROWS - 1};
	int row = seg - kind * ${ROWS - 1};
	ivec2 a = ivec2(strip, row);
	ivec2 b = kind == 0 ? ivec2(strip + 1, row) : ivec2(strip + kind - 1, row + 1);
	if (kind != 0) a.x = strip + kind - 1;
	vec2 pa = uSize * 0.5 + (warped(a.x, a.y) - ${SPACE * 0.5}.0) * uScale;
	vec2 pb = uSize * 0.5 + (warped(b.x, b.y) - ${SPACE * 0.5}.0) * uScale;
	vec2 d = pb - pa;
	float len = length(d);
	vec2 dir = len > 1e-6 ? d / len : vec2(1.0, 0.0);
	vec2 n = vec2(-dir.y, dir.x);
	float t = (c == 1 || c == 2 || c == 4) ? 1.0 : 0.0;
	float side = (c == 2 || c == 4 || c == 5) ? 1.0 : -1.0;
	// Half a pixel wide, extended by half a pixel at both ends to close the joins
	vec2 s = mix(pa, pb, t) + dir * (t * 2.0 - 1.0) * 0.5 + n * side * 0.5;
	vGray = 0.0;
	gl_Position = vec4(s.x / uSize.x * 2.0 - 1.0, 1.0 - s.y / uSize.y * 2.0, 0.0, 1.0);
}`

const STRIP_FRAGMENT = `#version 300 es
precision highp float;
flat in float vGray;
out vec4 outColor;
void main() {
	outColor = vec4(vec3(vGray), 1.0);
}`

const sketch = (p: p5) => {
	let seed: number
	let detAng = 0
	let detDes = 0
	let detAng2 = 0
	let detDes2 = 0
	let sub = 0
	let gl: WebGL2RenderingContext | null = null
	let glCanvas: HTMLCanvasElement
	let warpProgram: WebGLProgram
	let stripProgram: WebGLProgram
	let vao: WebGLVertexArrayObject | null = null
	let warpTexture: WebGLTexture | null = null
	let framebuffer: WebGLFramebuffer | null = null
	let noiseTexture: WebGLTexture | null = null
	let ready = false

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)

		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		detAng = p.random(0.001)
		detDes = p.random(0.02)
		detAng2 = p.random(0.001)
		detDes2 = p.random(0.01)
		sub = Math.trunc(p.random(60, 90)) * 2
		setupGl()
		ready = true
	}

	const setupGl = (): void => {
		if (!gl) {
			glCanvas = document.createElement("canvas")
			glCanvas.width = p.width
			glCanvas.height = p.height
			gl = glCanvas.getContext("webgl2", { antialias: true })
			if (!gl) throw new Error("WebGL2 is not available")
			if (!gl.getExtension("EXT_color_buffer_float")) {
				throw new Error("Float render targets are not available")
			}
			warpProgram = linkProgram(gl, QUAD_VERTEX, WARP_FRAGMENT)
			stripProgram = linkProgram(gl, STRIP_VERTEX, STRIP_FRAGMENT)
			vao = gl.createVertexArray()
			framebuffer = gl.createFramebuffer()
		}
		// One texel per grid point: a column per strip edge, a row per step
		warpTexture ??= gl.createTexture()
		gl.bindTexture(gl.TEXTURE_2D, warpTexture)
		gl.texImage2D(
			gl.TEXTURE_2D,
			0,
			gl.RGBA32F,
			columns(),
			ROWS,
			0,
			gl.RGBA,
			gl.FLOAT,
			null,
		)
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
		gl.bindTexture(gl.TEXTURE_2D, null)
		gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
		gl.framebufferTexture2D(
			gl.FRAMEBUFFER,
			gl.COLOR_ATTACHMENT0,
			gl.TEXTURE_2D,
			warpTexture,
			0,
		)
		gl.bindFramebuffer(gl.FRAMEBUFFER, null)
		noiseTexture = uploadNoiseTable(gl, noiseTable(seed), noiseTexture)
	}

	// Strip edges from -MARGIN to sub + MARGIN
	const columns = (): number => sub + MARGIN * 2 + 1

	p.draw = (): void => {
		if (!ready || !gl) return
		const phase = loopPhase(p)
		const s = Math.sin(phase)
		const c = 1 - Math.cos(phase)

		gl.disable(gl.DEPTH_TEST)
		gl.disable(gl.BLEND)
		gl.bindVertexArray(vao)

		// Warp every grid point
		gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer)
		gl.viewport(0, 0, columns(), ROWS)
		gl.useProgram(warpProgram)
		gl.uniform1f(gl.getUniformLocation(warpProgram, "uStripWidth"), SPACE / sub)
		gl.uniform4f(
			gl.getUniformLocation(warpProgram, "uDetail"),
			detAng,
			detDes,
			detAng2,
			detDes2,
		)
		gl.uniform3f(
			gl.getUniformLocation(warpProgram, "uFlowAngle"),
			ANGLE_FLOW * s,
			0,
			ANGLE_FLOW * c,
		)
		gl.uniform3f(
			gl.getUniformLocation(warpProgram, "uFlowPush"),
			0,
			PUSH_FLOW * s,
			PUSH_FLOW * c,
		)
		gl.activeTexture(gl.TEXTURE0)
		gl.bindTexture(gl.TEXTURE_2D, noiseTexture)
		gl.uniform1i(gl.getUniformLocation(warpProgram, "uNoiseTable"), 0)
		gl.drawArrays(gl.TRIANGLES, 0, 3)

		// Draw the strips from the warped grid
		gl.bindFramebuffer(gl.FRAMEBUFFER, null)
		gl.viewport(0, 0, p.width, p.height)
		gl.clearColor(1, 1, 1, 1)
		gl.clear(gl.COLOR_BUFFER_BIT)
		gl.useProgram(stripProgram)
		gl.uniform2f(
			gl.getUniformLocation(stripProgram, "uSize"),
			p.width,
			p.height,
		)
		gl.uniform1f(
			gl.getUniformLocation(stripProgram, "uScale"),
			p.min(p.width, p.height) / SPACE,
		)
		gl.activeTexture(gl.TEXTURE1)
		gl.bindTexture(gl.TEXTURE_2D, warpTexture)
		gl.uniform1i(gl.getUniformLocation(stripProgram, "uWarp"), 1)
		gl.drawArrays(gl.TRIANGLES, 0, (columns() - 1) * STRIP_VERTICES)
		gl.bindTexture(gl.TEXTURE_2D, null)
		gl.bindVertexArray(null)

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(glCanvas, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "opena_motion",
	})
}

new p5(sketch)
