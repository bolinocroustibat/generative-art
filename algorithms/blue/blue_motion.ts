import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Moving version of blue: the same translucent ribbon. The fixed coordinates of the four noise
// series that place its edges travel along small circles, so the ribbon slowly snakes and folds
// over itself. At time 0 it is the still's picture; it loops.

// Points along the ribbon
const COUNT = 10000
// Radius of the circles the noise coordinates follow, in noise units
const FLOW = 0.06

const VERTEX = `#version 300 es
in vec2 aPos;
in vec4 aColor;
uniform vec2 uSize;
out vec4 vColor;
void main() {
	gl_Position = vec4(aPos.x / uSize.x * 2.0 - 1.0, 1.0 - aPos.y / uSize.y * 2.0, 0.0, 1.0);
	vColor = aColor;
}`

const FRAGMENT = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() {
	outColor = vColor;
}`

type Renderer = {
	canvas: HTMLCanvasElement
	setColors: (colors: Float32Array) => void
	draw: (positions: Float32Array) => void
}

// The ribbon as one triangle strip with a color per vertex, on a WebGL2 canvas of its own
const createRenderer = (width: number, height: number): Renderer => {
	const canvas = document.createElement("canvas")
	canvas.width = width
	canvas.height = height
	const gl = canvas.getContext("webgl2", { antialias: true })
	if (!gl) throw new Error("WebGL2 is not available")
	const program = linkProgram(gl, VERTEX, FRAGMENT)
	const vao = gl.createVertexArray()
	gl.bindVertexArray(vao)
	const positionBuffer = gl.createBuffer()
	gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
	gl.bufferData(gl.ARRAY_BUFFER, COUNT * 2 * 2 * 4, gl.DYNAMIC_DRAW)
	const aPos = gl.getAttribLocation(program, "aPos")
	gl.enableVertexAttribArray(aPos)
	gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)
	const colorBuffer = gl.createBuffer()
	gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer)
	gl.bufferData(gl.ARRAY_BUFFER, COUNT * 2 * 4 * 4, gl.STATIC_DRAW)
	const aColor = gl.getAttribLocation(program, "aColor")
	gl.enableVertexAttribArray(aColor)
	gl.vertexAttribPointer(aColor, 4, gl.FLOAT, false, 0, 0)
	gl.bindVertexArray(null)
	const uSize = gl.getUniformLocation(program, "uSize")

	return {
		canvas,
		setColors: (colors) => {
			gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer)
			gl.bufferSubData(gl.ARRAY_BUFFER, 0, colors)
		},
		draw: (positions) => {
			gl.viewport(0, 0, width, height)
			gl.clearColor(1, 1, 1, 1)
			gl.clear(gl.COLOR_BUFFER_BIT)
			gl.disable(gl.DEPTH_TEST)
			gl.enable(gl.BLEND)
			gl.blendFuncSeparate(
				gl.SRC_ALPHA,
				gl.ONE_MINUS_SRC_ALPHA,
				gl.ONE,
				gl.ONE_MINUS_SRC_ALPHA,
			)
			gl.useProgram(program)
			gl.uniform2f(uSize, width, height)
			gl.bindVertexArray(vao)
			gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
			gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions)
			gl.drawArrays(gl.TRIANGLE_STRIP, 0, COUNT * 2)
			gl.bindVertexArray(null)
		},
	}
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let det = 0
	let renderer: Renderer | null = null
	const positions = new Float32Array(COUNT * 2 * 2)

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(99999))
		build()
	}

	const getColor = (v: number): p5.Color => {
		const value = Math.abs(v) % colors.length
		const c1 = p.color(colors[Math.trunc(value) % colors.length])
		const c2 = p.color(colors[Math.trunc(value + 1) % colors.length])
		return p.lerpColor(c1, c2, (value % 1) ** 0.9)
	}

	const build = (): void => {
		p.noiseSeed(seed)
		p.randomSeed(seed)

		det = p.random(0.001) * 4.1
		const ic = p.random(colors.length)
		const dc = p.random(0.01)

		// Both vertices of a point share its color, at alpha 120
		const vertexColors = new Float32Array(COUNT * 2 * 4)
		for (let i = 0; i < COUNT; i++) {
			const col = getColor(ic + dc * i)
			const r = p.red(col) / 255
			const g = p.green(col) / 255
			const b = p.blue(col) / 255
			vertexColors.set([r, g, b, 120 / 255, r, g, b, 120 / 255], i * 8)
		}
		if (!renderer) renderer = createRenderer(p.width, p.height)
		renderer.setColors(vertexColors)
	}

	p.draw = (): void => {
		if (!renderer) return
		const phase = loopPhase(p)
		const s = FLOW * Math.sin(phase)
		const c = FLOW * (1 - Math.cos(phase))
		const size = p.width
		for (let i = 0; i < COUNT; i++) {
			const t = i * det
			positions[i * 4] = (simplexNoise(t, s, seed + c) * 0.5 + 0.5) * size
			positions[i * 4 + 1] = (simplexNoise(c, t, seed - s) * 0.5 + 0.5) * size
			positions[i * 4 + 2] =
				(simplexNoise(t, 100 - c, seed + s) * 0.5 + 0.5) * size
			positions[i * 4 + 3] =
				(simplexNoise(100 - s, t, seed - c) * 0.5 + 0.5) * size
		}
		renderer.draw(positions)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(renderer.canvas, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(99999))
			build()
		},
		algorithmName: "blue/blue_motion",
	})
}

new p5(sketch)
