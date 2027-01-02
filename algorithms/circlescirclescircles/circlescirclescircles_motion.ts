import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of circlescirclescircles: the same circles of gradient triangles, nested six
// around each other over five levels. Each ring of six swings about the center of the circle that
// holds it, level against level, and carries its whole subtree with it, so the small circles
// wander inside the big ones. Big rings swing by a smaller angle, so every ring moves by a few
// pixels. At time 0 it is the still's picture; it loops.

type Rgb = [number, number, number]

// One circle of the tree, with the swing of the ring of six it holds
type Node = {
	parent: number
	x: number
	y: number
	r: number
	a: number
	cx: number
	cy: number
	cc: Rgb
	ic: number
	dc: number
	ringRadius: number
	dir: number
	amp: number
	offset: number
}

// Triangles per circle
const RES = 120
// Width of the texture that holds one transform per circle
const NODE_TEXTURE_WIDTH = 1024
// Phases sampled to know which circles ever come into view
const VISIBILITY_SAMPLES = 24
// How far, in pixels, a ring's circles move at most
const RING_TRAVEL = 20

const VERTEX = `#version 300 es
in vec2 aPos;
in vec3 aColor;
in float aNode;
uniform highp sampler2D uNodes;
uniform vec2 uSize;
out vec3 vColor;
void main() {
	int n = int(aNode + 0.5);
	vec4 t = texelFetch(uNodes, ivec2(n % ${NODE_TEXTURE_WIDTH}, n / ${NODE_TEXTURE_WIDTH}), 0);
	vec2 p = vec2(t.x * aPos.x - t.y * aPos.y, t.y * aPos.x + t.x * aPos.y) + t.zw;
	gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0);
	vColor = aColor;
}`

const FRAGMENT = `#version 300 es
precision highp float;
in vec3 vColor;
out vec4 outColor;
void main() {
	outColor = vec4(vColor, 1.0);
}`

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: Rgb[] = []
	let nodes: Node[] = []
	let background: Rgb = [0, 0, 0]
	let transforms = new Float32Array(0)
	let canvas: HTMLCanvasElement | null = null
	let gl: WebGL2RenderingContext | null = null
	let program: WebGLProgram | null = null
	let vao: WebGLVertexArrayObject | null = null
	let positionBuffer: WebGLBuffer | null = null
	let colorBuffer: WebGLBuffer | null = null
	let nodeBuffer: WebGLBuffer | null = null
	let nodeTexture: WebGLTexture | null = null
	let vertexCount = 0
	let textureRows = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		palette = colors.map((c) => {
			const color = p.color(c)
			return [p.red(color), p.green(color), p.blue(color)]
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const getColor = (value: number): Rgb => {
		const n = palette.length
		const v = value % n
		const c1 = palette[p.floor(v % n)]
		const c2 = palette[p.floor((v + 1) % n)]
		const t = v % 1
		return [
			c1[0] + (c2[0] - c1[0]) * t,
			c1[1] + (c2[1] - c1[1]) * t,
			c1[2] + (c2[2] - c1[2]) * t,
		]
	}

	// The still's random calls, in the same order, stored as a tree of circles
	const build = (): void => {
		p.randomSeed(seed)
		nodes = []
		background = getColor(p.random(colors.length * 2))
		const s = p.width * p.random(1, 10)
		const a = p.random(p.TWO_PI)
		const x = p.width / 2 + p.cos(a) * s * 0.2
		const y = p.height / 2 + p.sin(a) * s * 0.2
		circleRec(x, y, s, 5, -1)

		// Motion only, after all of the still's random calls
		for (const node of nodes) {
			node.amp = Math.min(0.4, RING_TRAVEL / Math.max(node.ringRadius, 1))
			node.offset = p.random(p.TWO_PI)
		}
		transforms = new Float32Array(nodes.length * 4)
		textureRows = Math.ceil(nodes.length / NODE_TEXTURE_WIDTH)
		upload(visibleNodes())
	}

	const circleRec = (
		x: number,
		y: number,
		s: number,
		lvl: number,
		parent: number,
	): void => {
		const r = s * 0.3
		const ss = r * 0.9
		// The still's fill() here is overridden by the per-vertex fills
		getColor(p.random(colors.length * 2))
		circle(x, y, s, parent, r, lvl)
		const index = nodes.length - 1
		if (lvl <= 0) return
		const cc = 6
		const da = p.TWO_PI / cc
		const a = p.random(p.TWO_PI)
		for (let i = 0; i < cc; i++) {
			circleRec(
				x + p.cos(a + da * i) * r,
				y + p.sin(a + da * i) * r,
				ss,
				lvl - 1,
				index,
			)
		}
	}

	const circle = (
		x: number,
		y: number,
		s: number,
		parent: number,
		ringRadius: number,
		lvl: number,
	): void => {
		const r = s * 0.5
		const a = p.random(p.TWO_PI)
		const rr = r * p.random(0.5, 1) * p.random(1)
		const aa = p.random(p.TWO_PI)
		const cx = p.cos(aa) * rr
		const cy = p.sin(aa) * rr
		const cc = getColor(p.random(colors.length * 2))
		const ic = p.random(colors.length * 2)
		const dc = p.random(colors.length * p.random(1))
		nodes.push({
			parent,
			x,
			y,
			r,
			a,
			cx,
			cy,
			cc,
			ic,
			dc,
			ringRadius: lvl > 0 ? ringRadius : 0,
			// Each level turns against the one that holds it
			dir: lvl % 2 === 0 ? 1 : -1,
			amp: 0,
			offset: 0,
		})
	}

	// Transform of every circle at this phase, as cos, sin and translation of a turn: a child is
	// its parent's transform followed by the parent's ring swing about the parent's center
	const computeTransforms = (phase: number): void => {
		for (let i = 0; i < nodes.length; i++) {
			const node = nodes[i]
			if (node.parent < 0) {
				transforms.set([1, 0, 0, 0], 0)
				continue
			}
			const parent = nodes[node.parent]
			const k = node.parent * 4
			const pc = transforms[k]
			const ps = transforms[k + 1]
			const phi =
				parent.dir *
				parent.amp *
				(Math.sin(phase + parent.offset) - Math.sin(parent.offset))
			const fc = Math.cos(phi)
			const fs = Math.sin(phi)
			// Swing about the parent's center c: x → R(φ)(x − c) + c
			const ox = parent.x - (fc * parent.x - fs * parent.y)
			const oy = parent.y - (fs * parent.x + fc * parent.y)
			const j = i * 4
			transforms[j] = pc * fc - ps * fs
			transforms[j + 1] = ps * fc + pc * fs
			transforms[j + 2] = pc * ox - ps * oy + transforms[k + 2]
			transforms[j + 3] = ps * ox + pc * oy + transforms[k + 3]
		}
	}

	// Circles smaller than a pixel add nothing; the others are kept when they are on the canvas
	// at any point of the loop
	const visibleNodes = (): boolean[] => {
		const visible = nodes.map(() => false)
		for (let sample = 0; sample < VISIBILITY_SAMPLES; sample++) {
			computeTransforms((sample / VISIBILITY_SAMPLES) * p.TWO_PI)
			for (let i = 0; i < nodes.length; i++) {
				const node = nodes[i]
				if (visible[i] || node.r < 0.3) continue
				const j = i * 4
				const x =
					transforms[j] * node.x -
					transforms[j + 1] * node.y +
					transforms[j + 2]
				const y =
					transforms[j + 1] * node.x +
					transforms[j] * node.y +
					transforms[j + 3]
				const margin = node.r + 2
				if (
					x + margin >= 0 &&
					x - margin <= p.width &&
					y + margin >= 0 &&
					y - margin <= p.height
				) {
					visible[i] = true
				}
			}
		}
		return visible
	}

	const setupGl = (): WebGL2RenderingContext | null => {
		if (gl) return gl
		canvas = document.createElement("canvas")
		canvas.width = p.width
		canvas.height = p.height
		gl = canvas.getContext("webgl2", { antialias: true })
		if (!gl) return null
		program = linkProgram(gl, VERTEX, FRAGMENT)
		positionBuffer = gl.createBuffer()
		colorBuffer = gl.createBuffer()
		nodeBuffer = gl.createBuffer()
		vao = gl.createVertexArray()
		gl.bindVertexArray(vao)
		const attribute = (
			buffer: WebGLBuffer | null,
			name: string,
			size: number,
			type: number,
			normalized: boolean,
		): void => {
			if (!gl || !program) return
			const location = gl.getAttribLocation(program, name)
			gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
			gl.enableVertexAttribArray(location)
			gl.vertexAttribPointer(location, size, type, normalized, 0, 0)
		}
		attribute(positionBuffer, "aPos", 2, gl.FLOAT, false)
		attribute(colorBuffer, "aColor", 3, gl.UNSIGNED_BYTE, true)
		attribute(nodeBuffer, "aNode", 1, gl.FLOAT, false)
		gl.bindVertexArray(null)
		nodeTexture = gl.createTexture()
		gl.bindTexture(gl.TEXTURE_2D, nodeTexture)
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
		return gl
	}

	// The triangles of every circle that comes into view, as in the still
	const upload = (visible: boolean[]): void => {
		const context = setupGl()
		if (!context) return
		let count = 0
		for (let i = 0; i < nodes.length; i++) if (visible[i]) count += RES * 3
		const positions = new Float32Array(count * 2)
		const vertexColors = new Uint8Array(count * 3)
		const vertexNodes = new Float32Array(count)
		let v = 0
		const push = (x: number, y: number, c: Rgb, n: number): void => {
			positions[v * 2] = x
			positions[v * 2 + 1] = y
			vertexColors[v * 3] = Math.round(c[0])
			vertexColors[v * 3 + 1] = Math.round(c[1])
			vertexColors[v * 3 + 2] = Math.round(c[2])
			vertexNodes[v] = n
			v++
		}
		const da = p.TWO_PI / RES
		for (let n = 0; n < nodes.length; n++) {
			if (!visible[n]) continue
			const { x, y, r, a, cx, cy, cc, ic, dc } = nodes[n]
			for (let i = 0; i < RES; i++) {
				const c1 = getColor(ic + p.map(p.abs(i - RES * 0.5) * 2, 0, RES, 0, dc))
				const c2 = getColor(
					ic + p.map(p.abs(i - RES * 0.5 + 1) * 2, 0, RES, 0, dc),
				)
				const a1 = da * i + a
				const a2 = da * (i + 0.05) + a + da
				push(x + p.cos(a1) * r, y + p.sin(a1) * r, c1, n)
				push(x + p.cos(a2) * r, y + p.sin(a2) * r, c2, n)
				push(x + cx, y + cy, cc, n)
			}
		}
		context.bindBuffer(context.ARRAY_BUFFER, positionBuffer)
		context.bufferData(context.ARRAY_BUFFER, positions, context.STATIC_DRAW)
		context.bindBuffer(context.ARRAY_BUFFER, colorBuffer)
		context.bufferData(context.ARRAY_BUFFER, vertexColors, context.STATIC_DRAW)
		context.bindBuffer(context.ARRAY_BUFFER, nodeBuffer)
		context.bufferData(context.ARRAY_BUFFER, vertexNodes, context.STATIC_DRAW)
		vertexCount = count
	}

	p.draw = (): void => {
		if (!gl || !canvas || !program) return
		computeTransforms(loopPhase(p))
		const texels = new Float32Array(NODE_TEXTURE_WIDTH * textureRows * 4)
		texels.set(transforms)
		gl.bindTexture(gl.TEXTURE_2D, nodeTexture)
		gl.texImage2D(
			gl.TEXTURE_2D,
			0,
			gl.RGBA32F,
			NODE_TEXTURE_WIDTH,
			textureRows,
			0,
			gl.RGBA,
			gl.FLOAT,
			texels,
		)
		gl.viewport(0, 0, canvas.width, canvas.height)
		gl.clearColor(
			background[0] / 255,
			background[1] / 255,
			background[2] / 255,
			1,
		)
		gl.clear(gl.COLOR_BUFFER_BIT)
		gl.disable(gl.DEPTH_TEST)
		gl.disable(gl.BLEND)
		gl.useProgram(program)
		gl.uniform2f(gl.getUniformLocation(program, "uSize"), p.width, p.height)
		gl.uniform1i(gl.getUniformLocation(program, "uNodes"), 0)
		gl.activeTexture(gl.TEXTURE0)
		gl.bindTexture(gl.TEXTURE_2D, nodeTexture)
		gl.bindVertexArray(vao)
		gl.drawArrays(gl.TRIANGLES, 0, vertexCount)
		gl.bindVertexArray(null)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(canvas, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "circlescirclescircles/circlescirclescircles_motion",
	})
}

new p5(sketch)
