import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960; the short side of the canvas is 960 units
const REF_SHORT = 960
// The original exports frames of a loop whose angle turns once every 60 frames
const LOOP_FRAMES = 60
const SEP = 2
const DET = 0.003

const VERTEX = `
attribute vec2 position;
uniform vec2 size;
void main() {
	vec2 clip = position / size * 2.0 - 1.0;
	gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
}`

const FRAGMENT = `
precision mediump float;
void main() {
	gl_FragColor = vec4(0.0, 0.0, 0.0, 120.0 / 255.0);
}`

// Fur: a hair every 2 units, combed by noise, its direction turning with time.
// Hundreds of thousands of translucent hairs a frame are too many for p5's line(): they are
// drawn as raw WebGL lines on an offscreen canvas (so their alpha still piles up), then
// copied to the sketch.
const sketch = (p: p5) => {
	let seed = 0
	let frame = 0
	let unit = 1
	let roots = new Float32Array(0)
	let verts = new Float32Array(0)
	let gl: WebGLRenderingContext | null = null
	let glCanvas: HTMLCanvasElement
	let buffer: WebGLBuffer | null = null
	let sizeLocation: WebGLUniformLocation | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		p.frameRate(30)
		setupGl()
		seed = p.floor(p.random(999999))
		generate()
	}

	const setupGl = (): void => {
		glCanvas = document.createElement("canvas")
		gl = glCanvas.getContext("webgl", {
			antialias: true,
			premultipliedAlpha: false,
		})
		if (!gl) return
		const compile = (type: number, source: string): WebGLShader | null => {
			const shader = gl?.createShader(type)
			if (!gl || !shader) return null
			gl.shaderSource(shader, source)
			gl.compileShader(shader)
			return shader
		}
		const program = gl.createProgram()
		const vs = compile(gl.VERTEX_SHADER, VERTEX)
		const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT)
		if (!program || !vs || !fs) return
		gl.attachShader(program, vs)
		gl.attachShader(program, fs)
		gl.linkProgram(program)
		gl.useProgram(program)
		buffer = gl.createBuffer()
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
		const position = gl.getAttribLocation(program, "position")
		gl.enableVertexAttribArray(position)
		gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0)
		sizeLocation = gl.getUniformLocation(program, "size")
		gl.enable(gl.BLEND)
		// Colors blend as usual; coverage accumulates so the copy composites correctly
		gl.blendFuncSeparate(
			gl.SRC_ALPHA,
			gl.ONE_MINUS_SRC_ALPHA,
			gl.ONE,
			gl.ONE_MINUS_SRC_ALPHA,
		)
	}

	// The jittered hair roots: the original reseeds every frame, so they never move
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / REF_SHORT
		const W = p.width / unit
		const H = p.height / unit
		const list: number[] = []
		for (let j = -10; j < H + 10; j += SEP) {
			for (let i = -10; i < W + 10; i += SEP) {
				list.push(i + SEP * p.random(-0.5, 0.5), j + SEP * p.random(-0.5, 0.5))
			}
		}
		roots = Float32Array.from(list)
		verts = new Float32Array(roots.length * 2)
	}

	p.draw = (): void => {
		frame++
		const da = p.map(frame % (LOOP_FRAMES * 4), 0, LOOP_FRAMES, 0, p.TWO_PI)
		const z = p.cos(da / 4)

		for (let k = 0; k < roots.length; k += 2) {
			const x = roots[k]
			const y = roots[k + 1]
			const n = p.noise(x * DET, y * DET, z)
			const a = n * p.TWO_PI + da
			const d = 2 + n * 28
			verts[k * 2] = x * unit
			verts[k * 2 + 1] = y * unit
			verts[k * 2 + 2] = (x + Math.cos(a) * d) * unit
			verts[k * 2 + 3] = (y + Math.sin(a) * d) * unit
		}

		p.background(250)
		if (!gl) return
		// One GL pixel per canvas unit, like the original's 1 px strokes
		if (glCanvas.width !== p.width || glCanvas.height !== p.height) {
			glCanvas.width = p.width
			glCanvas.height = p.height
		}
		gl.viewport(0, 0, glCanvas.width, glCanvas.height)
		gl.clearColor(0, 0, 0, 0)
		gl.clear(gl.COLOR_BUFFER_BIT)
		gl.uniform2f(sizeLocation, p.width, p.height)
		gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
		gl.bufferData(gl.ARRAY_BUFFER, verts, gl.DYNAMIC_DRAW)
		gl.drawArrays(gl.LINES, 0, verts.length / 2)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.drawImage(glCanvas, 0, 0, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pelosnoise2",
	})
}

new p5(sketch)
