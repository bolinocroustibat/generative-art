import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// A sphere of 800,000 points crumpled four times by simplex noise, floating in an open box
// whose walls fade toward the viewer, seen through a very wide lens.
// Drawn in a space 960 units tall, scaled to the canvas.

type Rgb = [number, number, number]

const POINTS = 800000

const pointVertex = `
attribute vec3 aPosition;
attribute vec4 aColor;
uniform float uSize;
varying vec4 vColor;
void main() {
	gl_Position = vec4(aPosition, 1.0);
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

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const u = p.height / 960
		const background = rcol()
		p.background(background[0], background[1], background[2])

		const fov = p.PI / 1.14
		// Eye at the usual distance for a 60 degree view, then the lens is widened
		const cz = p.height / 2 / Math.tan(p.PI / 6)
		const aspect = p.width / p.height
		p.camera(0, 0, cz, 0, 0, 0, 0, 1, 0)
		p.perspective(fov, aspect, cz / 10, cz * 10)

		const size = (960 * 2 * p.width) / p.height
		const half = size * 0.5
		const rot = p.random(0.45)
		const rx = p.random(-rot, rot)
		const ry = p.random(-rot, rot)
		const rz = p.random(-rot, rot) * 4

		p.push()
		p.noStroke()
		p.scale(u)
		p.rotateX(rx)
		p.rotateY(ry)
		p.rotateZ(rz)
		// Four walls, opaque at the back and transparent at the front
		const wall = (corners: number[][]): void => {
			p.beginShape(p.QUADS)
			for (let k = 0; k < 4; k++) {
				if (k % 2 === 0) {
					const c = rcol()
					const alpha = k === 0 ? p.random(p.random(255), 255) : 0
					p.fill(c[0], c[1], c[2], alpha)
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

		const det1 = p.random(0.002) * 0.4
		const det2 = p.random(0.002) * 0.4
		const det3 = p.random(0.002) * 0.4
		p.random(60)
		p.random(10)
		p.random(30)
		const ss = half
		const m1 = p.random(0.5, 1.5)
		const m2 = p.random(0.5, 1.5)

		// Rotation matrix X * Y * Z applied to each point
		const [cx, sx, cy, sy, cr, sr] = [
			Math.cos(rx),
			Math.sin(rx),
			Math.cos(ry),
			Math.sin(ry),
			Math.cos(rz),
			Math.sin(rz),
		]
		const f = 1 / Math.tan(fov / 2)
		const near = cz / 10
		const positions = new Float32Array(POINTS * 3)
		const colors = new Uint8Array(POINTS * 4)
		const depths = new Float32Array(POINTS)
		let count = 0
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
			// Rotate Z, then Y, then X
			let [x, y, z] = pt
			;[x, y] = [x * cr - y * sr, x * sr + y * cr]
			;[x, z] = [x * cy + z * sy, -x * sy + z * cy]
			;[y, z] = [y * cx - z * sx, y * sx + z * cx]
			const depth = cz - z * u
			if (depth < near) continue
			positions[count * 3] = (f / aspect) * ((x * u) / depth)
			positions[count * 3 + 1] = -f * ((y * u) / depth)
			positions[count * 3 + 2] = 0
			colors[count * 4] = c[0]
			colors[count * 4 + 1] = c[1]
			colors[count * 4 + 2] = c[2]
			colors[count * 4 + 3] = alpha
			depths[count] = depth
			count++
		}
		// Far points first so near ones cover them
		const order = new Uint32Array(count)
		for (let i = 0; i < count; i++) order[i] = i
		order.sort((a, b) => depths[b] - depths[a])
		const sortedPositions = new Float32Array(count * 3)
		const sortedColors = new Uint8Array(count * 4)
		for (let i = 0; i < count; i++) {
			const o = order[i]
			sortedPositions.set(positions.subarray(o * 3, o * 3 + 3), i * 3)
			sortedColors.set(colors.subarray(o * 4, o * 4 + 4), i * 4)
		}
		drawPoints(
			sortedPositions,
			sortedColors,
			count,
			Math.max(1, u * p.pixelDensity()),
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

	const drawPoints = (
		positions: Float32Array,
		colors: Uint8Array,
		count: number,
		size: number,
	): void => {
		const gl = p.drawingContext as WebGLRenderingContext
		if (!program) program = linkProgram(gl, pointVertex, pointFragment)
		gl.useProgram(program)
		gl.disable(gl.DEPTH_TEST)
		gl.enable(gl.BLEND)
		gl.blendEquation(gl.FUNC_ADD)
		gl.blendFuncSeparate(
			gl.SRC_ALPHA,
			gl.ONE_MINUS_SRC_ALPHA,
			gl.ONE,
			gl.ONE_MINUS_SRC_ALPHA,
		)
		gl.uniform1f(gl.getUniformLocation(program, "uSize"), size)
		const attributes: [string, ArrayBufferView, number, number, boolean][] = [
			["aPosition", positions, 3, gl.FLOAT, false],
			["aColor", colors, 4, gl.UNSIGNED_BYTE, true],
		]
		const buffers: WebGLBuffer[] = []
		const locations: number[] = []
		for (const [name, data, components, type, normalized] of attributes) {
			const location = gl.getAttribLocation(program, name)
			const buffer = gl.createBuffer()
			buffers.push(buffer)
			locations.push(location)
			gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
			gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
			gl.enableVertexAttribArray(location)
			gl.vertexAttribPointer(location, components, type, normalized, 0, 0)
		}
		gl.drawArrays(gl.POINTS, 0, count)
		for (const location of locations) gl.disableVertexAttribArray(location)
		for (const buffer of buffers) gl.deleteBuffer(buffer)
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
			generate()
		},
		algorithmName: "balcon",
	})
}

new p5(sketch)
