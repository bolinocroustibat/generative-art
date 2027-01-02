import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of lelex: the same faint grid and woven ribbons of lines strung between four
// grid points. Each of the four corners of a ribbon drifts around a small circle, so the
// surfaces slowly twist and morph. The grid is drawn once; the ribbons are added up as WebGL
// lines each frame. At time 0 it is the still's picture; it loops.

// Radius of the circles the ribbon corners follow, in the 960 x 960 space
const DRIFT = 22

type Ribbon = {
	// Corners x1, y1 ... x4, y4, in the 960 x 960 space
	corners: number[]
	// Starting angles of the corners on their circles
	angles: number[]
	// Lines across the ribbon: dis + 1 steps
	dis: number
}

const VERTEX = `#version 300 es
in vec2 aPos;
in vec4 aColor;
uniform vec2 uSize;
out vec4 vColor;
void main() {
	vColor = aColor;
	gl_Position = vec4(aPos.x / uSize.x * 2.0 - 1.0, 1.0 - aPos.y / uSize.y * 2.0, 0.0, 1.0);
}`

const FRAGMENT = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() {
	outColor = vColor;
}`

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let unit = 1
	let offsetX = 0
	let offsetY = 0
	let ribbons: Ribbon[] = []
	// Two lines per step of each ribbon, two corners per line
	let positions = new Float32Array(0)
	let grid: HTMLCanvasElement
	let gl: WebGL2RenderingContext | null = null
	let glCanvas: HTMLCanvasElement
	let program: WebGLProgram
	let vao: WebGLVertexArrayObject | null = null
	let positionBuffer: WebGLBuffer | null = null
	let colorBuffer: WebGLBuffer | null = null
	let lastPhase = -1
	let ready = false

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = p.color(colors[Math.floor(v) % n])
		const c2 = p.color(colors[Math.floor(v + 1) % n])
		return p.lerpColor(c1, c2, (v % 1) ** 10.8)
	}

	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)

		// Drawn in a 960 x 960 space, scaled and centered on the canvas
		unit = p.min(p.width, p.height) / 960
		offsetX = (p.width - 960 * unit) / 2
		offsetY = (p.height - 960 * unit) / 2
		const size = 960

		grid = document.createElement("canvas")
		grid.width = p.width
		grid.height = p.height
		const g = grid.getContext("2d")
		if (!g) throw new Error("Canvas 2D is not available")
		g.fillStyle = "#000"
		g.fillRect(0, 0, p.width, p.height)
		g.setTransform(unit, 0, 0, unit, offsetX, offsetY)
		g.globalCompositeOperation = "lighter"
		g.lineWidth = 1

		const cc = p.floor(p.random(30, 50))
		const ss = size / cc
		const bb = 1
		for (let i = bb; i <= cc - 1; i++) {
			g.strokeStyle = `rgba(155, 155, 155, ${(p.random(20, 40) * 0.4) / 255})`
			g.beginPath()
			g.moveTo(i * ss, ss * bb)
			g.lineTo(i * ss, size - ss * bb)
			g.stroke()
			g.beginPath()
			g.moveTo(ss * bb, i * ss)
			g.lineTo(size - ss * bb, i * ss)
			g.stroke()
		}

		// Woven ribbons: lines across two pairs of grid segments, with oscillating alpha
		ribbons = []
		const colorData: number[] = []
		// Thin lines cover less than the one pixel a WebGL line fills
		const coverage = Math.min(1, unit)
		for (let i = 0; i < 30; i++) {
			const corners: number[] = []
			for (let k = 0; k < 8; k++)
				corners.push(p.floor(p.random(2, cc - 1)) * ss)
			const [x1, y1, x2, y2, x3, y3, x4, y4] = corners
			const ic = p.random(colors.length)
			const dc = p.random(0.1) / 30
			const alp = p.random(120, 180) * 0.09
			let dis = p.max(p.dist(x1, y1, x2, y2), p.dist(x3, y3, x4, y4))
			dis = p.floor(dis * p.random(0.15, 0.35))
			const velOscAlp = p.random(20)
			p.random(30)
			p.random(30)
			for (let j = 0; j <= dis; j++) {
				const v = j / dis
				const oscAlp = p.cos(v * velOscAlp) * 0.5 + 0.5
				const col = getColor(ic + dc * j)
				const a = ((alp + oscAlp * alp * 0.8) / 255) * coverage
				const rgba = [
					p.red(col) / 255,
					p.green(col) / 255,
					p.blue(col) / 255,
					a,
				]
				for (let k = 0; k < 4; k++) colorData.push(...rgba)
			}
			ribbons.push({ corners, angles: [], dis })
		}
		// Motion only: the corners' starting angles, after all of the picture's random calls
		for (const ribbon of ribbons) {
			for (let k = 0; k < 4; k++) ribbon.angles.push(p.random(p.TAU))
		}
		positions = new Float32Array((colorData.length / 4) * 2)
		upload(new Float32Array(colorData))
		lastPhase = -1
		ready = true
	}

	const upload = (colorData: Float32Array): void => {
		if (!gl) {
			glCanvas = document.createElement("canvas")
			gl = glCanvas.getContext("webgl2", {
				antialias: true,
				premultipliedAlpha: true,
			})
			if (!gl) throw new Error("WebGL2 is not available")
			program = linkProgram(gl, VERTEX, FRAGMENT)
			vao = gl.createVertexArray()
			gl.bindVertexArray(vao)
			positionBuffer = gl.createBuffer()
			gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
			const aPos = gl.getAttribLocation(program, "aPos")
			gl.enableVertexAttribArray(aPos)
			gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)
			colorBuffer = gl.createBuffer()
			gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer)
			const aColor = gl.getAttribLocation(program, "aColor")
			gl.enableVertexAttribArray(aColor)
			gl.vertexAttribPointer(aColor, 4, gl.FLOAT, false, 0, 0)
			gl.bindVertexArray(null)
		}
		glCanvas.width = p.width
		glCanvas.height = p.height
		gl.bindBuffer(gl.ARRAY_BUFFER, colorBuffer)
		gl.bufferData(gl.ARRAY_BUFFER, colorData, gl.STATIC_DRAW)
		gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
		gl.bufferData(gl.ARRAY_BUFFER, positions.byteLength, gl.DYNAMIC_DRAW)
	}

	// The ribbons' line ends at this phase, in canvas pixels
	const updatePositions = (phase: number): void => {
		const q: number[] = new Array(8)
		let o = 0
		for (const { corners, angles, dis } of ribbons) {
			for (let k = 0; k < 4; k++) {
				const a = angles[k]
				const x = corners[k * 2] + DRIFT * (Math.cos(phase + a) - Math.cos(a))
				const y =
					corners[k * 2 + 1] + DRIFT * (Math.sin(phase + a) - Math.sin(a))
				q[k * 2] = offsetX + x * unit
				q[k * 2 + 1] = offsetY + y * unit
			}
			const [x1, y1, x2, y2, x3, y3, x4, y4] = q
			for (let j = 0; j <= dis; j++) {
				const v = j / dis
				positions[o++] = x1 + (x2 - x1) * v
				positions[o++] = y1 + (y2 - y1) * v
				positions[o++] = x3 + (x4 - x3) * v
				positions[o++] = y3 + (y4 - y3) * v
				positions[o++] = x1 + (x3 - x1) * v
				positions[o++] = y1 + (y3 - y1) * v
				positions[o++] = x2 + (x4 - x2) * v
				positions[o++] = y2 + (y4 - y2) * v
			}
		}
	}

	p.draw = (): void => {
		if (!ready || !gl) return
		const phase = loopPhase(p)
		if (phase === lastPhase) return
		lastPhase = phase
		updatePositions(phase)

		gl.viewport(0, 0, p.width, p.height)
		gl.clearColor(0, 0, 0, 1)
		gl.clear(gl.COLOR_BUFFER_BIT)
		gl.disable(gl.DEPTH_TEST)
		gl.enable(gl.BLEND)
		// Added up, like the still's ADD blend mode; the alpha stays opaque
		gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE)
		gl.useProgram(program)
		gl.uniform2f(gl.getUniformLocation(program, "uSize"), p.width, p.height)
		gl.bindVertexArray(vao)
		gl.bindBuffer(gl.ARRAY_BUFFER, positionBuffer)
		gl.bufferSubData(gl.ARRAY_BUFFER, 0, positions)
		gl.drawArrays(gl.LINES, 0, positions.length / 2)
		gl.bindVertexArray(null)

		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.globalCompositeOperation = "source-over"
		ctx.drawImage(grid, 0, 0)
		ctx.globalCompositeOperation = "lighter"
		ctx.drawImage(glCanvas, 0, 0)
		ctx.globalCompositeOperation = "source-over"
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "lelex_motion",
	})
}

new p5(sketch)
