import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	multiplyMat4,
	setupKeyboardControls,
	triangulatePoints,
} from "../../helpers/index.ts"

type Rect = { x: number; y: number; w: number; h: number }
type Vec = [number, number, number]
type Rgba = [number, number, number, number]

// Drawn in a 960 x 960 space, scaled to the canvas
const SPACE = 960
const ZOOM = 2.1
const DEPTH = 4000

// Hundreds of thousands of lit windows are far too many for p5's box(), so the whole
// city is drawn with raw WebGL2: plain triangles and lines, plus instanced windows.
const MESH_VERTEX = `#version 300 es
precision highp float;
in vec3 aPosition;
in vec3 aNormal;
in vec4 aColor;
uniform mat4 uProjection;
uniform mat4 uModel;
uniform bool uLit;
uniform float uDepthBias;
out vec4 vColor;
vec3 shade(vec3 color, vec3 normal) {
	vec3 n = normalize(mat3(uModel) * normal);
	vec3 light = vec3(120.0 / 255.0);
	light += vec3(10.0, 20.0, 30.0) / 255.0 * abs(dot(n, normalize(vec3(0.0, 0.5, 1.0))));
	light += vec3(180.0, 160.0, 160.0) / 255.0 * abs(dot(n, normalize(vec3(0.8, -0.5, 1.0))));
	return min(color * light, vec3(1.0));
}
void main() {
	gl_Position = uProjection * uModel * vec4(aPosition, 1.0);
	gl_Position.z -= uDepthBias;
	vColor = uLit ? vec4(shade(aColor.rgb, aNormal), aColor.a) : aColor;
}
`

const WINDOW_VERTEX = `#version 300 es
precision highp float;
in vec3 aCorner; // u, v and layer: 0 is the dark frame, 1 the pane
in vec3 iCenter;
in vec4 iShape; // angle, width, height, facing side
in vec3 iColor;
uniform mat4 uProjection;
uniform mat4 uModel;
out vec4 vColor;
vec3 shade(vec3 color, vec3 normal) {
	vec3 n = normalize(mat3(uModel) * normal);
	vec3 light = vec3(120.0 / 255.0);
	light += vec3(10.0, 20.0, 30.0) / 255.0 * abs(dot(n, normalize(vec3(0.0, 0.5, 1.0))));
	light += vec3(180.0, 160.0, 160.0) / 255.0 * abs(dot(n, normalize(vec3(0.8, -0.5, 1.0))));
	return min(color * light, vec3(1.0));
}
void main() {
	vec3 across = vec3(cos(iShape.x), sin(iShape.x), 0.0);
	vec3 normal = vec3(-sin(iShape.x), cos(iShape.x), 0.0) * iShape.w;
	bool pane = aCorner.z > 0.5;
	vec2 size = pane ? max(iShape.yz - 0.4, 0.0) : iShape.yz + 0.4;
	vec3 position = iCenter + across * aCorner.x * size.x + vec3(0.0, 0.0, aCorner.y * size.y);
	position += normal * (pane ? 0.07 : 0.05);
	gl_Position = uProjection * uModel * vec4(position, 1.0);
	vColor = pane ? vec4(shade(iColor, normal), 1.0) : vec4(0.0, 0.0, 0.0, 240.0 / 255.0);
}
`

const FRAGMENT = `#version 300 es
precision highp float;
in vec4 vColor;
out vec4 outColor;
void main() {
	outColor = vColor;
}
`

const sketch = (p: p5) => {
	let seed: number
	let colors: number[][] = []
	let meshProgram: WebGLProgram
	let windowProgram: WebGLProgram

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		const gl = p.drawingContext as WebGL2RenderingContext
		meshProgram = linkProgram(gl, MESH_VERTEX, FRAGMENT)
		windowProgram = linkProgram(gl, WINDOW_VERTEX, FRAGMENT)
		colors = (await getColorPalette()).map((hex) => {
			const c = p.color(hex)
			return [p.red(c) / 255, p.green(c) / 255, p.blue(c) / 255]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	// Smooth walk along the palette
	const getColor = (): Vec => {
		const v = p.random(colors.length) % colors.length
		const c1 = colors[Math.floor(v) % colors.length]
		const c2 = colors[Math.floor(v + 1) % colors.length]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)

		const rx = p.PI * 0.25 + p.random(-0.3, 0.2)
		const rz = p.PI * (0.25 + p.random(10.5))
		const cx = Math.cos(rx)
		const sx = Math.sin(rx)
		const cz = Math.cos(rz)
		const sz = Math.sin(rz)
		const rotateX = [1, 0, 0, 0, 0, cx, sx, 0, 0, -sx, cx, 0, 0, 0, 0, 1]
		const rotateZ = [cz, sz, 0, 0, -sz, cz, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]
		const scale = [ZOOM, 0, 0, 0, 0, ZOOM, 0, 0, 0, 0, ZOOM, 0, 0, 0, 0, 1]
		const model = multiplyMat4(rotateX, multiplyMat4(rotateZ, scale))
		// A wall faces the camera when its normal points to +Z once rotated
		const facing = (nx: number, ny: number): number =>
			(nx * sz + ny * cz) * sx >= 0 ? 1 : -1

		// Quad-tree split of the square, biased to the oldest cells
		const rects: Rect[] = [
			{ x: -SPACE * 0.5, y: -SPACE * 0.5, w: SPACE, h: SPACE },
		]
		for (let i = 0; i < 100; i++) {
			const r = rects[p.floor(p.random(rects.length * 0.5))]
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			rects.push({ x: r.x, y: r.y, w: mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y, w: r.w - mw, h: mh })
			rects.push({ x: r.x + mw, y: r.y + mh, w: r.w - mw, h: r.h - mh })
			rects.push({ x: r.x, y: r.y + mh, w: mw, h: r.h - mh })
			rects.splice(rects.indexOf(r), 1)
		}
		const triangles = triangulatePoints(
			rects.map((r) => ({ x: r.x + r.w * 0.5, y: r.y + r.h * 0.5 })),
		)

		const fills: number[] = []
		const floorLines: number[] = []
		const lines: number[] = []
		const windows: number[] = []

		const fillVertex = (v: Vec, n: Vec, c: Rgba): void => {
			fills.push(v[0], v[1], v[2], n[0], n[1], n[2], c[0], c[1], c[2], c[3])
		}
		const line = (target: number[], a: Vec, b: Vec, alpha: number): void => {
			target.push(a[0], a[1], a[2], 0, 0, 0, 0, 0, 0, alpha)
			target.push(b[0], b[1], b[2], 0, 0, 0, 0, 0, 0, alpha)
		}

		// Gray floor, very thin outlines
		p.random(200)
		for (const [a, b, c] of triangles) {
			if (p.random(1) < 0.2) continue
			p.random(1)
			const g = p.random(200) / 255
			const corners: Vec[] = [
				[a.x, a.y, 0],
				[b.x, b.y, 0],
				[c.x, c.y, 0],
			]
			for (const v of corners) fillVertex(v, [0, 0, 1], [g, g, g, 1])
			for (let k = 0; k < 3; k++) {
				line(floorLines, corners[k], corners[(k + 1) % 3], 0.35)
			}
		}

		// A grid of windows across a wall
		const wall = (
			p1: Vec,
			p2: Vec,
			p4: Vec,
			sub1: number,
			sub2: number,
		): void => {
			const ang = Math.atan2(p2[1] - p1[1], p2[0] - p1[0])
			const side = facing(-Math.sin(ang), Math.cos(ang))
			const pos = p.random(0.2, 0.8) * p.random(1)
			const ww =
				(p.dist(p1[0], p1[1], p2[0], p2[1]) / sub2) * p.random(0.2, 0.9)
			const hh = (Math.abs(p2[2] - p4[2]) / sub1) * p.random(0.2, 0.9)
			for (let j = 0; j < sub2; j++) {
				const m1 = (j + 0.5) / sub2
				const x = p1[0] + (p2[0] - p1[0]) * m1
				const y = p1[1] + (p2[1] - p1[1]) * m1
				for (let i = 0; i < sub1; i++) {
					const z = p1[2] + (p4[2] - p1[2]) * ((i + 0.5) / sub1)
					const lit = p.random(1) < pos
					windows.push(x, y, z, ang, ww, hh, side)
					if (lit) windows.push(1, 220 / 255, 200 / 255)
					else windows.push(0, 0, 0)
				}
			}
		}

		// Prisms on every triangle, outlined, windows on their three walls
		for (const [a, b, c] of triangles) {
			const h = p.random(200) * p.random(1)
			const col = getColor()
			const color: Rgba = [col[0], col[1], col[2], 1]
			const top: Vec[] = [
				[a.x, a.y, h],
				[b.x, b.y, h],
				[c.x, c.y, h],
			]
			const bottom: Vec[] = [
				[a.x, a.y, 0],
				[b.x, b.y, 0],
				[c.x, c.y, 0],
			]
			for (const v of top) fillVertex(v, [0, 0, 1], color)
			for (const [i, j] of [
				[0, 1],
				[2, 1],
				[0, 2],
			]) {
				const dx = top[j][0] - top[i][0]
				const dy = top[j][1] - top[i][1]
				const len = Math.hypot(dx, dy) || 1
				const n: Vec = [-dy / len, dx / len, 0]
				for (const v of [
					top[i],
					top[j],
					bottom[j],
					top[i],
					bottom[j],
					bottom[i],
				]) {
					fillVertex(v, n, color)
				}
				line(lines, top[i], top[j], 240 / 255)
				line(lines, top[j], bottom[j], 240 / 255)
				line(lines, bottom[j], bottom[i], 240 / 255)
				line(lines, bottom[i], top[i], 240 / 255)
			}

			const sub1 = p.floor(p.random(16, 23))
			const sub2 = p.floor(p.random(16, 23))
			wall(top[0], top[1], bottom[0], sub1, sub2)
			wall(top[2], top[1], bottom[2], sub1, sub2)
			wall(top[0], top[2], bottom[0], sub1, sub2)
		}

		render(model, fills, [...floorLines, ...lines], windows)
	}

	const render = (
		model: number[],
		fills: number[],
		lines: number[],
		windows: number[],
	): void => {
		const gl = p.drawingContext as WebGL2RenderingContext
		const unit = p.min(p.width, p.height) / SPACE
		const halfW = p.width / unit / 2
		const halfH = p.height / unit / 2
		// Orthographic, +Y down the screen, nearer points have larger Z
		const projection = [
			1 / halfW,
			0,
			0,
			0,
			0,
			-1 / halfH,
			0,
			0,
			0,
			0,
			-1 / DEPTH,
			0,
			0,
			0,
			0,
			1,
		]

		const previousProgram = gl.getParameter(gl.CURRENT_PROGRAM)
		gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
		gl.clear(gl.DEPTH_BUFFER_BIT)
		gl.enable(gl.DEPTH_TEST)
		gl.depthFunc(gl.LEQUAL)
		gl.depthMask(true)
		gl.disable(gl.CULL_FACE)
		gl.enable(gl.BLEND)
		gl.blendFuncSeparate(
			gl.SRC_ALPHA,
			gl.ONE_MINUS_SRC_ALPHA,
			gl.ONE,
			gl.ONE_MINUS_SRC_ALPHA,
		)

		const setMatrices = (program: WebGLProgram): void => {
			gl.useProgram(program)
			gl.uniformMatrix4fv(
				gl.getUniformLocation(program, "uProjection"),
				false,
				new Float32Array(projection),
			)
			gl.uniformMatrix4fv(
				gl.getUniformLocation(program, "uModel"),
				false,
				new Float32Array(model),
			)
		}

		const bindAttributes = (
			program: WebGLProgram,
			attributes: [string, number, number][],
			stride: number,
			divisor: number,
		): void => {
			for (const [name, size, offset] of attributes) {
				const location = gl.getAttribLocation(program, name)
				if (location < 0) continue
				gl.enableVertexAttribArray(location)
				gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset)
				gl.vertexAttribDivisor(location, divisor)
			}
		}

		const drawMesh = (data: number[], mode: number, lit: boolean): void => {
			if (data.length === 0) return
			const vao = gl.createVertexArray()
			gl.bindVertexArray(vao)
			const buffer = gl.createBuffer()
			gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
			gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
			bindAttributes(
				meshProgram,
				[
					["aPosition", 3, 0],
					["aNormal", 3, 12],
					["aColor", 4, 24],
				],
				40,
				0,
			)
			gl.uniform1i(gl.getUniformLocation(meshProgram, "uLit"), lit ? 1 : 0)
			gl.uniform1f(
				gl.getUniformLocation(meshProgram, "uDepthBias"),
				lit ? 0 : 0.0005,
			)
			gl.drawArrays(mode, 0, data.length / 10)
			gl.bindVertexArray(null)
			gl.deleteBuffer(buffer)
			gl.deleteVertexArray(vao)
		}

		setMatrices(meshProgram)
		drawMesh(fills, gl.TRIANGLES, true)

		// Windows: a dark frame quad, then the pane in front of it
		const corners: number[] = []
		for (const layer of [0, 1]) {
			corners.push(
				...[-0.5, -0.5, layer, 0.5, -0.5, layer, 0.5, 0.5, layer],
				...[-0.5, -0.5, layer, 0.5, 0.5, layer, -0.5, 0.5, layer],
			)
		}
		setMatrices(windowProgram)
		const vao = gl.createVertexArray()
		gl.bindVertexArray(vao)
		const cornerBuffer = gl.createBuffer()
		gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer)
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW)
		bindAttributes(windowProgram, [["aCorner", 3, 0]], 12, 0)
		const instanceBuffer = gl.createBuffer()
		gl.bindBuffer(gl.ARRAY_BUFFER, instanceBuffer)
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(windows), gl.STATIC_DRAW)
		bindAttributes(
			windowProgram,
			[
				["iCenter", 3, 0],
				["iShape", 4, 12],
				["iColor", 3, 28],
			],
			40,
			1,
		)
		gl.drawArraysInstanced(
			gl.TRIANGLES,
			0,
			corners.length / 3,
			windows.length / 10,
		)
		gl.bindVertexArray(null)
		gl.deleteBuffer(cornerBuffer)
		gl.deleteBuffer(instanceBuffer)
		gl.deleteVertexArray(vao)

		setMatrices(meshProgram)
		drawMesh(lines, gl.LINES, false)

		gl.bindBuffer(gl.ARRAY_BUFFER, null)
		gl.useProgram(previousProgram)
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "ciscis002",
	})
}

new p5(sketch)
