import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// Moving version of balcon: the same crumpled sphere of 800,000 points in an open box, seen
// through a very wide lens. The camera sways slowly around the room's random rotation, turning a
// little on each axis and coming back. The points are stored once, sorted far to near at time 0,
// and turned and projected on the GPU. At time 0 it is the still's picture; it loops.
// Drawn in a space 960 units tall, scaled to the canvas.

type Rgb = [number, number, number]

const POINTS = 800000

// Largest sway about each axis, in radians: small, since the lens is very wide
const SWAY = 0.08

// Turns each point with uRotation, then projects it like the walls: points nearer than the near
// plane are moved out of view
const pointVertex = `
precision highp float;
attribute vec3 aPosition;
attribute vec4 aColor;
uniform mat3 uRotation;
uniform float uSize;
uniform float uUnit;
uniform float uCameraZ;
uniform float uNear;
uniform vec2 uFocal;
varying vec4 vColor;
void main() {
	vec3 q = uRotation * aPosition * uUnit;
	float depth = uCameraZ - q.z;
	if (depth < uNear) {
		gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
	} else {
		gl_Position = vec4(uFocal.x * q.x, -uFocal.y * q.y, 0.0, depth);
	}
	gl_PointSize = uSize;
	vColor = aColor;
}
`

const pointFragment = `
precision mediump float;
varying vec4 vColor;
void main() {
	gl_FragColor = vColor;
}
`

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let program: WebGLProgram | null = null
	let vao: WebGLVertexArrayObject | null = null
	let buffers: WebGLBuffer[] = []
	let count = 0
	let unit = 1
	// The room's rotation about X, Y and Z, and the sway of each axis, from -1 to 1
	let room: [number, number, number] = [0, 0, 0]
	let sway: [number, number, number] = [0, 0, 0]
	let wallColors: { fill: Rgb; alpha: number }[] = []
	let background: Rgb = [0, 0, 0]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.height / 960
		background = rcol()

		const size = (960 * 2 * p.width) / p.height
		const half = size * 0.5
		const rot = p.random(0.45)
		const rx = p.random(-rot, rot)
		const ry = p.random(-rot, rot)
		const rz = p.random(-rot, rot) * 4
		room = [rx, ry, rz]

		// Four walls, opaque at the back and transparent at the front: two colors each
		wallColors = []
		for (let w = 0; w < 4; w++) {
			for (let k = 0; k < 4; k += 2) {
				const c = rcol()
				const alpha = k === 0 ? p.random(p.random(255), 255) : 0
				wallColors.push({ fill: c, alpha })
			}
		}

		const det1 = p.random(0.002) * 0.4
		const det2 = p.random(0.002) * 0.4
		const det3 = p.random(0.002) * 0.4
		p.random(60)
		p.random(10)
		p.random(30)
		const ss = half
		const m1 = p.random(0.5, 1.5)
		const m2 = p.random(0.5, 1.5)

		// Rotation matrix X * Y * Z, used only to sort the points far to near at time 0
		const [cx, sx, cy, sy, cr, sr] = [
			Math.cos(rx),
			Math.sin(rx),
			Math.cos(ry),
			Math.sin(ry),
			Math.cos(rz),
			Math.sin(rz),
		]
		const cz = p.height / 2 / Math.tan(p.PI / 6)
		const positions = new Float32Array(POINTS * 3)
		const colors = new Uint8Array(POINTS * 4)
		const depths = new Float32Array(POINTS)
		for (let i = 0; i < POINTS; i++) {
			const a1 = p.random(p.TAU)
			const a2 = p.random(p.PI)
			const amp = 0.7
			let pt: [number, number, number] = [
				Math.cos(a1) * Math.cos(a2) * amp * ss,
				Math.sin(a1) * Math.cos(a2) * amp * ss,
				Math.sin(a2) * amp * ss,
			]
			pt = def(pt, det1)
			pt = def(pt, det2)
			pt = def(pt, det3)
			pt = def(pt, det2)
			const c = getColor(a1 * m2 + a2 * m1)
			const alpha = p.random(200, 255)
			positions.set(pt, i * 3)
			colors[i * 4] = c[0]
			colors[i * 4 + 1] = c[1]
			colors[i * 4 + 2] = c[2]
			colors[i * 4 + 3] = alpha
			// Rotate Z, then Y, then X
			let [x, y, z] = pt
			;[x, y] = [x * cr - y * sr, x * sr + y * cr]
			;[x, z] = [x * cy + z * sy, -x * sy + z * cy]
			;[y, z] = [y * cx - z * sx, y * sx + z * cx]
			depths[i] = cz - z * unit
		}
		// Far points first so near ones cover them; the order stays that of time 0, which the
		// small sway barely changes
		const order = new Uint32Array(POINTS)
		for (let i = 0; i < POINTS; i++) order[i] = i
		order.sort((a, b) => depths[b] - depths[a])
		const sortedPositions = new Float32Array(POINTS * 3)
		const sortedColors = new Uint8Array(POINTS * 4)
		for (let i = 0; i < POINTS; i++) {
			const o = order[i]
			sortedPositions.set(positions.subarray(o * 3, o * 3 + 3), i * 3)
			sortedColors.set(colors.subarray(o * 4, o * 4 + 4), i * 4)
		}
		count = POINTS
		uploadPoints(sortedPositions, sortedColors)

		// How much each axis sways: drawn after the still's random calls
		sway = [p.random(-1, 1), p.random(-1, 1), p.random(-1, 1)]
	}

	p.draw = (): void => {
		if (!vao) return
		const phase = loopPhase(p)
		// Around Y it peaks at 4 s; around X and Z it swings out and back
		const out = (1 - Math.cos(phase)) / 2
		const rx = room[0] + Math.sin(phase) * SWAY * sway[0]
		const ry = room[1] + out * SWAY * (sway[1] < 0 ? -1 : 1)
		const rz = room[2] + Math.sin(phase) * SWAY * sway[2]
		p.background(background[0], background[1], background[2])

		const fov = p.PI / 1.14
		// Eye at the usual distance for a 60 degree view, then the lens is widened
		const cz = p.height / 2 / Math.tan(p.PI / 6)
		const aspect = p.width / p.height
		p.camera(0, 0, cz, 0, 0, 0, 0, 1, 0)
		p.perspective(fov, aspect, cz / 10, cz * 10)

		const size = (960 * 2 * p.width) / p.height
		const half = size * 0.5
		p.push()
		p.noStroke()
		p.scale(unit)
		p.rotateX(rx)
		p.rotateY(ry)
		p.rotateZ(rz)
		let wallColor = 0
		const wall = (corners: number[][]): void => {
			p.beginShape(p.QUADS)
			for (let k = 0; k < 4; k++) {
				if (k % 2 === 0) {
					const { fill, alpha } = wallColors[wallColor++]
					p.fill(fill[0], fill[1], fill[2], alpha)
				}
				const [x, y, z] = corners[k]
				p.vertex(x * half, y * half, z * half)
			}
			p.endShape()
		}
		wall([
			[-1, 1, -1],
			[1, 1, -1],
			[1, 1, 1],
			[-1, 1, 1],
		])
		wall([
			[-1, -1, -1],
			[1, -1, -1],
			[1, -1, 1],
			[-1, -1, 1],
		])
		wall([
			[-1, -1, -1],
			[-1, 1, -1],
			[-1, 1, 1],
			[-1, -1, 1],
		])
		wall([
			[1, -1, -1],
			[1, 1, -1],
			[1, 1, 1],
			[1, -1, 1],
		])
		p.pop()

		// Rotation matrix X * Y * Z, column-major
		const [cx, sx, cy, sy, cr, sr] = [
			Math.cos(rx),
			Math.sin(rx),
			Math.cos(ry),
			Math.sin(ry),
			Math.cos(rz),
			Math.sin(rz),
		]
		const rotation = new Float32Array([
			cy * cr,
			sx * sy * cr + cx * sr,
			-cx * sy * cr + sx * sr,
			-cy * sr,
			-sx * sy * sr + cx * cr,
			cx * sy * sr + sx * cr,
			sy,
			-sx * cy,
			cx * cy,
		])
		const f = 1 / Math.tan(fov / 2)
		drawPoints(
			rotation,
			f / aspect,
			f,
			cz,
			cz / 10,
			Math.max(1, unit * p.pixelDensity()),
		)
	}

	// Moves a point along a noise-driven direction, up to 200 units
	const def = (
		[x, y, z]: [number, number, number],
		det: number,
	): [number, number, number] => {
		const n = simplexNoise(x * det, y * det, z * det)
		const a1 = n * Math.PI
		const a2 = n * Math.PI * 2
		const na = simplexNoise(z * det, x * det, z * det) * 200
		return [
			x + Math.cos(a1) * Math.sin(a2) * na,
			y + Math.sin(a1) * Math.sin(a2) * na,
			z + Math.cos(a2) * na,
		]
	}

	// Stores the sorted points in GPU buffers, once per picture
	const uploadPoints = (positions: Float32Array, colors: Uint8Array): void => {
		const gl = p.drawingContext as WebGL2RenderingContext
		if (!program) program = linkProgram(gl, pointVertex, pointFragment)
		if (vao) gl.deleteVertexArray(vao)
		for (const buffer of buffers) gl.deleteBuffer(buffer)
		buffers = []
		vao = gl.createVertexArray()
		gl.bindVertexArray(vao)
		const attributes: [string, ArrayBufferView, number, number, boolean][] = [
			["aPosition", positions, 3, gl.FLOAT, false],
			["aColor", colors, 4, gl.UNSIGNED_BYTE, true],
		]
		for (const [name, data, components, type, normalized] of attributes) {
			const location = gl.getAttribLocation(program, name)
			const buffer = gl.createBuffer()
			buffers.push(buffer)
			gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
			gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
			gl.enableVertexAttribArray(location)
			gl.vertexAttribPointer(location, components, type, normalized, 0, 0)
		}
		gl.bindVertexArray(null)
		gl.bindBuffer(gl.ARRAY_BUFFER, null)
	}

	const drawPoints = (
		rotation: Float32Array,
		focalX: number,
		focalY: number,
		cameraZ: number,
		near: number,
		size: number,
	): void => {
		const gl = p.drawingContext as WebGL2RenderingContext
		const points = program
		if (!points || !vao) return
		const previousProgram = gl.getParameter(gl.CURRENT_PROGRAM)
		gl.useProgram(points)
		gl.disable(gl.DEPTH_TEST)
		gl.enable(gl.BLEND)
		gl.blendEquation(gl.FUNC_ADD)
		gl.blendFuncSeparate(
			gl.SRC_ALPHA,
			gl.ONE_MINUS_SRC_ALPHA,
			gl.ONE,
			gl.ONE_MINUS_SRC_ALPHA,
		)
		const uniform = (name: string): WebGLUniformLocation | null =>
			gl.getUniformLocation(points, name)
		gl.uniformMatrix3fv(uniform("uRotation"), false, rotation)
		gl.uniform1f(uniform("uSize"), size)
		gl.uniform1f(uniform("uUnit"), unit)
		gl.uniform1f(uniform("uCameraZ"), cameraZ)
		gl.uniform1f(uniform("uNear"), near)
		gl.uniform2f(uniform("uFocal"), focalX, focalY)
		gl.bindVertexArray(vao)
		gl.drawArrays(gl.POINTS, 0, count)
		gl.bindVertexArray(null)
		gl.useProgram(previousProgram)
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
		gl.enable(gl.DEPTH_TEST)
	}

	const getColor = (value: number): Rgb => {
		const n = rgbColors.length
		const v = Math.abs(value) % n
		const c1 = rgbColors[Math.floor(v) % n]
		const c2 = rgbColors[Math.floor(v + 1) % n]
		const t = (v % 1) ** 0.6
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "balcon_motion",
	})
}

new p5(sketch)
