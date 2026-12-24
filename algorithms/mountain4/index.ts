import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]

const VERTEX_SOURCE = `
attribute vec2 position;
attribute vec4 color;
uniform vec2 resolution;
varying vec4 vColor;
void main() {
	vec2 clip = position / resolution * 2.0 - 1.0;
	gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
	vColor = color;
}
`

const FRAGMENT_SOURCE = `
precision mediump float;
varying vec4 vColor;
void main() {
	gl_FragColor = vColor;
}
`

// Floats per vertex: x, y, r, g, b, a
const STRIDE = 6

// Per-vertex colored quads need a GPU: they are drawn on an offscreen WebGL canvas,
// then copied onto the p5 canvas.
const createRenderer = (
	width: number,
	height: number,
	density: number,
): {
	canvas: HTMLCanvasElement
	clear: (color: Rgb) => void
	draw: (data: Float32Array, count: number, mode: "triangles" | "lines") => void
} => {
	const canvas = document.createElement("canvas")
	canvas.width = Math.round(width * density)
	canvas.height = Math.round(height * density)
	const gl = canvas.getContext("webgl", {
		alpha: false,
		antialias: true,
		preserveDrawingBuffer: true,
	})
	if (!gl) throw new Error("WebGL is not available")

	const compile = (type: number, source: string): WebGLShader => {
		const shader = gl.createShader(type)
		if (!shader) throw new Error("Cannot create shader")
		gl.shaderSource(shader, source)
		gl.compileShader(shader)
		if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
			throw new Error(gl.getShaderInfoLog(shader) ?? "Shader error")
		}
		return shader
	}
	const program = gl.createProgram()
	gl.attachShader(program, compile(gl.VERTEX_SHADER, VERTEX_SOURCE))
	gl.attachShader(program, compile(gl.FRAGMENT_SHADER, FRAGMENT_SOURCE))
	gl.linkProgram(program)
	gl.useProgram(program)

	const buffer = gl.createBuffer()
	gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
	const position = gl.getAttribLocation(program, "position")
	const color = gl.getAttribLocation(program, "color")
	gl.enableVertexAttribArray(position)
	gl.enableVertexAttribArray(color)
	gl.vertexAttribPointer(position, 2, gl.FLOAT, false, STRIDE * 4, 0)
	gl.vertexAttribPointer(color, 4, gl.FLOAT, false, STRIDE * 4, 8)
	gl.uniform2f(gl.getUniformLocation(program, "resolution"), width, height)
	gl.viewport(0, 0, canvas.width, canvas.height)
	gl.enable(gl.BLEND)
	gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)

	return {
		canvas,
		clear: (rgb: Rgb): void => {
			gl.clearColor(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255, 1)
			gl.clear(gl.COLOR_BUFFER_BIT)
		},
		draw: (data, count, mode): void => {
			gl.bufferData(
				gl.ARRAY_BUFFER,
				data.subarray(0, count * STRIDE),
				gl.STREAM_DRAW,
			)
			gl.drawArrays(mode === "triangles" ? gl.TRIANGLES : gl.LINES, 0, count)
		},
	}
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	let renderer: ReturnType<typeof createRenderer>

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		renderer = createRenderer(p.width, p.height, p.pixelDensity())
		seed = p.floor(p.random(999999))
		generate()
	}

	// Same as getColor(v) in the original: lerp between neighbors in the palette
	const getColor = (v: number): Rgb => {
		const n = rgbColors.length
		const position = Math.abs(v) % n
		const c1 = rgbColors[Math.floor(position) % n]
		const c2 = rgbColors[Math.floor(position + 1) % n]
		const t = position % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const background = getRandomColor(p, colors)
		renderer.clear([p.red(background), p.green(background), p.blue(background)])

		// The Processing sketch was 960 px tall
		const unit = p.height / 960
		const cc = p.floor(p.random(160, 320 * 2))
		const ss = (p.height * 1) / cc
		const steps = Math.floor((p.width * 0.4) / unit)
		const depth = 10 * unit

		const fills = new Float32Array((steps + 1) * 6 * STRIDE)
		const lines = new Float32Array((steps + 1) * 8 * STRIDE)

		let det = p.random(0.006) / unit
		for (let i = 0; i < cc; i++) {
			const mountain: [number, number][] = []
			let lx = 0
			let ly = (i + 0.5) * ss
			det *= p.random(0.99, 1.01)
			let vel = 0.8 + p.noise(lx * det, ly * det) * 1.2
			vel *= 4 * unit
			for (let j = 0; j <= steps; j++) {
				const ang = p.map(
					p.noise(lx * det, ly * det),
					0,
					1,
					p.PI * 1.5,
					p.PI * 2.5,
				)
				mountain.push([lx, ly])
				lx += p.cos(ang) * vel
				ly += p.sin(ang) * vel
			}
			// Keeps the random sequence of the original (unused stroke and fill picks)
			getRandomColor(p, colors)
			const weight = p.random(0.5, 1.2)
			getRandomColor(p, colors)

			const ic = Math.abs(Math.cos(i * 0.2) * colors.length)
			const dc = p.random(0.099, 0.1)
			// stroke(0, 8) at this weight, drawn as hairlines on the dense canvas
			const lineAlpha = Math.min(1, (8 / 255) * weight * p.pixelDensity())

			let f = 0
			let l = 0
			const pushFill = (x: number, y: number, c: Rgb, a: number): void => {
				fills.set([x, y, c[0] / 255, c[1] / 255, c[2] / 255, a], f * STRIDE)
				f++
			}
			const pushLine = (x: number, y: number): void => {
				lines.set([x, y, 0, 0, 0, lineAlpha], l * STRIDE)
				l++
			}
			for (let j = 0; j < mountain.length - 1; j++) {
				const [x1, y1] = mountain[j]
				const [x2, y2] = mountain[j + 1]
				const col1 = getColor(ic + dc * j)
				const col2 = getColor(ic + dc * j + dc)
				// Quad (p1, p2, p2 + depth, p1 + depth) as two triangles
				pushFill(x1, y1, col1, 1)
				pushFill(x2, y2, col2, 1)
				pushFill(x2, y2 + depth, col2, 0)
				pushFill(x1, y1, col1, 1)
				pushFill(x2, y2 + depth, col2, 0)
				pushFill(x1, y1 + depth, col1, 0)
				// Quad outline
				pushLine(x1, y1)
				pushLine(x2, y2)
				pushLine(x2, y2)
				pushLine(x2, y2 + depth)
				pushLine(x2, y2 + depth)
				pushLine(x1, y1 + depth)
				pushLine(x1, y1 + depth)
				pushLine(x1, y1)
			}
			renderer.draw(fills, f, "triangles")
			renderer.draw(lines, l, "lines")
		}

		p.clear()
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.drawImage(renderer.canvas, 0, 0, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mountain4",
	})
}

new p5(sketch)
