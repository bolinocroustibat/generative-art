import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	loopPhase,
	multiplyMat4,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { cameraMatrix } from "./batch.ts"

// Moving version of fieeee: the same banded columns between a floor and a ceiling that share a
// painted texture. The camera pans slowly to one side of the room and back, so new columns come into
// view. At time 0 it is the still's picture; it loops.
// Every column is one instance of a single lathe mesh, bent to its radii in the vertex shader,
// with its band colors in a data texture: nothing is rebuilt while it moves.

// The camera keeps a 720-pixel-high framing on any canvas
const DESIGN_HEIGHT = 720
const TEXTURE_SIZE = 2048
// Quads around a column, and bands from bottom to top
const AROUND = 80
const BANDS = 160

const COLUMN_VERTEX = `#version 300 es
in vec3 aCorner;
in vec4 aColumn;
uniform mat4 uMatrix;
uniform float uHeight;
uniform sampler2D uColors;
out vec3 vColor;
const float PI = 3.14159265358979;
void main() {
	float ring = aCorner.y;
	float y = mix(-uHeight, uHeight, ring / ${BANDS}.0);
	float bulge = abs(cos(mix(-PI * 0.5, PI * 0.5, ring / ${BANDS}.0)));
	float r = mix(aColumn.z, aColumn.w, bulge);
	float a = aCorner.x / ${AROUND}.0 * PI * 2.0;
	vec3 position = vec3(aColumn.x + cos(a) * r, y, aColumn.y + sin(a) * r);
	vColor = texelFetch(uColors, ivec2(int(aCorner.z), gl_InstanceID), 0).rgb;
	gl_Position = uMatrix * vec4(position, 1.0);
}`

const COLUMN_FRAGMENT = `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 outColor;
void main() {
	outColor = vec4(vColor, 1.0);
}`

const PLANE_VERTEX = `#version 300 es
in vec2 aUv;
uniform mat4 uMatrix;
uniform float uY;
uniform float uSize;
out vec2 vUv;
void main() {
	vUv = aUv;
	vec3 position = vec3((aUv.x - 0.5) * uSize, uY, (aUv.y - 0.5) * uSize);
	gl_Position = uMatrix * vec4(position, 1.0);
}`

const PLANE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTexture;
out vec4 outColor;
void main() {
	outColor = vec4(texture(uTexture, vUv).rgb, 1.0);
}`

type Scene = {
	background: [number, number, number]
	fov: number
	rotation: number
	h: number
	swing: number
	columns: number[]
	colors: Uint8Array
	count: number
	texture: HTMLCanvasElement
}

// Raw WebGL2 on a canvas of its own: the columns instanced, then the floor and the ceiling
const createRenderer = (width: number, height: number) => {
	const canvas = document.createElement("canvas")
	canvas.width = width
	canvas.height = height
	const gl = canvas.getContext("webgl2", { antialias: true })
	if (!gl) throw new Error("WebGL2 is not available")
	const columnProgram = linkProgram(gl, COLUMN_VERTEX, COLUMN_FRAGMENT)
	const planeProgram = linkProgram(gl, PLANE_VERTEX, PLANE_FRAGMENT)

	// The lathe: six corners per quad, as (step around, ring, band)
	const corners: number[] = []
	for (let j = 0; j < BANDS; j++) {
		for (let i = 0; i < AROUND; i++) {
			corners.push(i, j, j, i + 1, j, j, i + 1, j + 1, j)
			corners.push(i, j, j, i + 1, j + 1, j, i, j + 1, j)
		}
	}
	const columnVao = gl.createVertexArray()
	gl.bindVertexArray(columnVao)
	const cornerBuffer = gl.createBuffer()
	gl.bindBuffer(gl.ARRAY_BUFFER, cornerBuffer)
	gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(corners), gl.STATIC_DRAW)
	const aCorner = gl.getAttribLocation(columnProgram, "aCorner")
	gl.enableVertexAttribArray(aCorner)
	gl.vertexAttribPointer(aCorner, 3, gl.FLOAT, false, 0, 0)
	const columnBuffer = gl.createBuffer()
	gl.bindBuffer(gl.ARRAY_BUFFER, columnBuffer)
	const aColumn = gl.getAttribLocation(columnProgram, "aColumn")
	gl.enableVertexAttribArray(aColumn)
	gl.vertexAttribPointer(aColumn, 4, gl.FLOAT, false, 0, 0)
	gl.vertexAttribDivisor(aColumn, 1)

	const planeVao = gl.createVertexArray()
	gl.bindVertexArray(planeVao)
	const uvBuffer = gl.createBuffer()
	gl.bindBuffer(gl.ARRAY_BUFFER, uvBuffer)
	gl.bufferData(
		gl.ARRAY_BUFFER,
		new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]),
		gl.STATIC_DRAW,
	)
	const aUv = gl.getAttribLocation(planeProgram, "aUv")
	gl.enableVertexAttribArray(aUv)
	gl.vertexAttribPointer(aUv, 2, gl.FLOAT, false, 0, 0)
	gl.bindVertexArray(null)

	const makeTexture = (): WebGLTexture => {
		const t = gl.createTexture()
		gl.bindTexture(gl.TEXTURE_2D, t)
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
		return t
	}
	const colorTexture = makeTexture()
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
	const floorTexture = makeTexture()
	let scene: Scene | null = null

	return {
		canvas,
		upload: (next: Scene): void => {
			scene = next
			gl.bindBuffer(gl.ARRAY_BUFFER, columnBuffer)
			gl.bufferData(
				gl.ARRAY_BUFFER,
				new Float32Array(next.columns),
				gl.STATIC_DRAW,
			)
			gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
			gl.bindTexture(gl.TEXTURE_2D, colorTexture)
			gl.texImage2D(
				gl.TEXTURE_2D,
				0,
				gl.RGBA8,
				BANDS,
				Math.max(1, next.count),
				0,
				gl.RGBA,
				gl.UNSIGNED_BYTE,
				next.colors,
			)
			gl.bindTexture(gl.TEXTURE_2D, floorTexture)
			gl.texImage2D(
				gl.TEXTURE_2D,
				0,
				gl.RGBA,
				gl.RGBA,
				gl.UNSIGNED_BYTE,
				next.texture,
			)
		},
		draw: (phase: number): void => {
			if (!scene) return
			const s = scene
			const eyeZ = DESIGN_HEIGHT / 2 / Math.tan(Math.PI / 6)
			const cameraZ = DESIGN_HEIGHT / 2 / Math.tan(s.fov / 2)
			const view = cameraMatrix(
				s.fov,
				width / height,
				eyeZ,
				cameraZ / 100,
				cameraZ * 100,
				s.rotation,
			)
			// The camera pans: the room turns about the vertical axis through the eye
			const a = (s.swing * (1 - Math.cos(phase))) / 2
			const c = Math.cos(a)
			const n = Math.sin(a)
			const turn = [
				c,
				0,
				-n,
				0,
				0,
				1,
				0,
				0,
				n,
				0,
				c,
				0,
				-n * eyeZ,
				0,
				eyeZ - c * eyeZ,
				1,
			]
			const matrix = new Float32Array(multiplyMat4(Array.from(view), turn))

			gl.viewport(0, 0, width, height)
			gl.clearColor(
				s.background[0] / 255,
				s.background[1] / 255,
				s.background[2] / 255,
				1,
			)
			gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT)
			gl.enable(gl.DEPTH_TEST)
			gl.depthFunc(gl.LEQUAL)

			gl.useProgram(columnProgram)
			gl.uniformMatrix4fv(
				gl.getUniformLocation(columnProgram, "uMatrix"),
				false,
				matrix,
			)
			gl.uniform1f(gl.getUniformLocation(columnProgram, "uHeight"), s.h)
			gl.activeTexture(gl.TEXTURE0)
			gl.bindTexture(gl.TEXTURE_2D, colorTexture)
			gl.uniform1i(gl.getUniformLocation(columnProgram, "uColors"), 0)
			gl.bindVertexArray(columnVao)
			gl.drawArraysInstanced(gl.TRIANGLES, 0, corners.length / 3, s.count)

			gl.useProgram(planeProgram)
			gl.uniformMatrix4fv(
				gl.getUniformLocation(planeProgram, "uMatrix"),
				false,
				matrix,
			)
			gl.uniform1f(gl.getUniformLocation(planeProgram, "uSize"), TEXTURE_SIZE)
			gl.bindTexture(gl.TEXTURE_2D, floorTexture)
			gl.uniform1i(gl.getUniformLocation(planeProgram, "uTexture"), 0)
			gl.bindVertexArray(planeVao)
			for (const y of [-s.h, s.h]) {
				gl.uniform1f(gl.getUniformLocation(planeProgram, "uY"), y)
				gl.drawArrays(gl.TRIANGLES, 0, 6)
			}
			gl.bindVertexArray(null)
		},
	}
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let renderer: ReturnType<typeof createRenderer> | null = null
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
		const v = value % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, v % 1)
	}

	// The still's random calls, in the same order: the columns are stored, the texture painted
	const build = (): void => {
		ready = false
		p.noiseSeed(seed)
		p.randomSeed(seed)

		const bg = getColor(p.random(colors.length))
		const background: [number, number, number] = [
			p.red(bg),
			p.green(bg),
			p.blue(bg),
		]
		const fov = p.PI / p.random(1.1, 3)
		const rotation = p.random(p.TWO_PI)

		const size = TEXTURE_SIZE
		const sub = p.floor(p.random(8, 20))
		const h = p.random(80, 300)

		const texture = p.createGraphics(size, size)
		texture.pixelDensity(1)
		const sss = size / sub
		texture.noStroke()
		for (let j = 0; j < sub; j++) {
			for (let i = 0; i < sub; i++) {
				texture.fill(getColor(p.random(colors.length / 2)))
				texture.rect(i * sss, j * sss, sss, sss)
			}
		}

		const columns: number[] = []
		const bandColors: number[] = []
		const count = p.pow(sub, 1.8)
		for (let i = 0; i < count; i++) {
			const x = p.floor(p.random(sub))
			const y = p.floor(p.random(sub))
			const s = p.floor(p.random(1, 4))
			const sb = p.floor(p.random(s, s * 10))

			const s1 = sss * s
			const s2 = s1 * p.random(0.04, 0.3)
			columns.push(x * sss - size / 2, y * sss - size / 2, s1, s2)
			for (let j = 0; j < BANDS; j++) {
				const c = getColor(p.random(colors.length))
				bandColors.push(p.red(c), p.green(c), p.blue(c), 255)
			}

			texture.fill(255, 0, 0)
			texture.ellipse(x * sss, y * sss, sss * 0.5, sss * 0.5)

			for (let j = 0; j < sb; j++) {
				const ss = p.map(j, 0, sb, 1, 0) * s * sss
				texture.fill(getColor(p.random(colors.length)))
				texture.ellipse(x * sss, y * sss, ss, ss)
			}
		}

		// Motion only, after all of the still's random calls: how far the room turns, and which way
		const swing = p.random(0.2, 0.35) * (p.random(1) < 0.5 ? -1 : 1)

		renderer ??= createRenderer(p.width, p.height)
		renderer.upload({
			background,
			fov,
			rotation,
			h,
			swing,
			columns,
			colors: new Uint8Array(bandColors.map((v) => Math.round(v))),
			count: columns.length / 4,
			texture: texture.elt as HTMLCanvasElement,
		})
		texture.remove()
		ready = true
	}

	p.draw = (): void => {
		if (!ready || !renderer) return
		renderer.draw(loopPhase(p))
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.drawImage(renderer.canvas, 0, 0, p.width, p.height)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "fieeee_motion",
	})
}

new p5(sketch)
