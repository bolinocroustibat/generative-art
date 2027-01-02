import type p5 from "p5"
import { simplexNoise } from "./simplexNoise"
import { linkProgram } from "./webgl"

type Point = { x: number; y: number }

// Hex color with an alpha in 0..255, as a CSS rgba() string
export const rgba = (p: p5, color: string, alpha = 255): string => {
	const c = p.color(color)
	return `rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${alpha / 255})`
}

// Filled polygon with a linear gradient running from one point to another
export const gradientQuad = (
	ctx: CanvasRenderingContext2D,
	points: Point[],
	from: Point,
	to: Point,
	color1: string,
	color2: string,
): void => {
	const gradient = ctx.createLinearGradient(from.x, from.y, to.x, to.y)
	gradient.addColorStop(0, color1)
	gradient.addColorStop(1, color2)
	ctx.fillStyle = gradient
	ctx.beginPath()
	ctx.moveTo(points[0].x, points[0].y)
	for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y)
	ctx.closePath()
	ctx.fill()
}

export const midpoint = (a: Point, b: Point): Point => ({
	x: (a.x + b.x) * 0.5,
	y: (a.y + b.y) * 0.5,
})

// Noise displacement field and the shapes drawn through it
export const createWarp = (p: p5, amplitude: number) => {
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0

	const reset = (): void => {
		desAng = p.random(1000)
		detAng = p.random(0.0008)
		desDes = p.random(1000)
		detDes = p.random(0.006, 0.001) * 0.5
	}

	const desform = (x: number, y: number): Point => {
		const ang =
			simplexNoise(desAng + x * detAng, desAng + y * detAng) * p.TAU * 2
		const des =
			simplexNoise(desDes + x * detDes, desDes + y * detDes) * amplitude
		return { x: x + Math.cos(ang) * des, y: y + Math.sin(ang) * des }
	}

	const vline = (x1: number, y1: number, x2: number, y2: number): void => {
		const cc = Math.max(Math.floor(p.dist(x1, y1, x2, y2) * 0.2), 2)
		for (let i = 0; i < cc; i++) {
			const v = i / (cc - 1)
			const q = desform(p.lerp(x1, x2, v), p.lerp(y1, y2, v))
			p.vertex(q.x, q.y)
		}
	}

	const vrect = (x: number, y: number, w: number, h: number): void => {
		const x1 = x - w * 0.5
		const y1 = y - h * 0.5
		const x2 = x + w * 0.5
		const y2 = y + h * 0.5
		p.beginShape()
		vline(x1, y1, x2, y1)
		vline(x2, y1, x2, y2)
		vline(x2, y2, x1, y2)
		vline(x1, y2, x1, y1)
		p.endShape(p.CLOSE)
	}

	// Disc as a fan of warped triangles, each stroked on its own
	const circle = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const cc = Math.floor(Math.max(8, r * Math.PI))
		const da = p.TAU / cc
		const c = desform(x, y)
		let prev = desform(x + r, y)
		p.beginShape(p.TRIANGLES)
		for (let i = 1; i <= cc; i++) {
			const q = desform(x + Math.cos(da * i) * r, y + Math.sin(da * i) * r)
			p.vertex(q.x, q.y)
			p.vertex(prev.x, prev.y)
			p.vertex(c.x, c.y)
			prev = q
		}
		p.endShape()
	}

	// The noise offsets and scales of the field, for a sketch that moves it
	const field = () => ({ desAng, detAng, desDes, detDes })

	return { reset, desform, vrect, circle, field }
}

export type Warp = ReturnType<typeof createWarp>

export type MovingWarpOptions = {
	amplitude: number // length of the warp's push, in units, as given to createWarp
	angleDrift: number // radius, in noise units, of the circle the push's direction field drifts along
	lengthDrift: number // the same for the push's length field
	step: number // spacing of the grid the change of the warp is sampled on, in units
	margin: number // how far that grid reaches past the canvas, in units
}

// A warped shape: its points before the warp, and where the still's warp puts them
type WarpShape = {
	base: Float32Array
	warped: Float32Array
	fill: string
	stroke: string | null
	// A disc: the first point is its center, the others its rim
	disc: boolean
}

// The ground layer on the GPU: each point's place before the warp and at time 0, moved by the
// change of the push read from a texture of the grid and interpolated as in `place` below
const GROUND_VERTEX = `#version 300 es
precision highp float;
precision highp int;
in vec2 base;
in vec2 warped;
in vec4 color;
uniform sampler2D delta;
uniform vec2 grid;
uniform float step;
uniform float margin;
uniform float unit;
uniform vec2 resolution;
uniform float alpha;
out vec4 vColor;
vec2 node(int i, int j) {
	return texelFetch(delta, ivec2(i, j), 0).xy;
}
void main() {
	vec2 g = clamp((base + margin) / step, vec2(0.0), grid - 1.001);
	ivec2 c = ivec2(g);
	vec2 f = g - vec2(c);
	vec2 d = node(c.x, c.y) * (1.0 - f.x) * (1.0 - f.y) +
		node(c.x + 1, c.y) * f.x * (1.0 - f.y) +
		node(c.x, c.y + 1) * (1.0 - f.x) * f.y +
		node(c.x + 1, c.y + 1) * f.x * f.y;
	vec2 clip = (warped + d) * unit / resolution * 2.0 - 1.0;
	gl_Position = vec4(clip.x, -clip.y, 0.0, 1.0);
	vColor = vec4(color.rgb, color.a * alpha);
}`

const GROUND_FRAGMENT = `#version 300 es
precision mediump float;
in vec4 vColor;
out vec4 fragColor;
void main() {
	fragColor = vec4(vColor.rgb * vColor.a, vColor.a);
}`

/**
 * The shapes of a warp (createWarp), stored once with their points, then drawn each frame with
 * the warp's two noise fields (the direction and the length of each push) drifted along small
 * circles: at phase 0 they are where the still draws them, and they loop. Shapes that reach no
 * further than the push from the canvas are skipped. Shapes stored while `setGround(true)` holds
 * are the ground: drawn first, under all the others, on the GPU (fills, then outlines), for
 * pictures with tens of thousands of small shapes.
 */
export const createMovingWarp = (
	p: p5,
	warp: Warp,
	options: MovingWarpOptions,
) => {
	const { amplitude, angleDrift, lengthDrift, step, margin } = options
	let shapes: WarpShape[] = []
	let ground: WarpShape[] = []
	let width = 0
	let height = 0
	let fill = "#fff"
	let stroke: string | null = null
	let onGround = false
	// The warp field's grid: columns, rows, the push at time 0 on each node, and its change
	let cols = 0
	let rows = 0
	let push0: Float32Array = new Float32Array(0)
	let delta: Float32Array = new Float32Array(0)
	// The ground's WebGL2 canvas and buffers, made when there is a ground
	let gl: WebGL2RenderingContext | null = null
	let program: WebGLProgram
	let texture: WebGLTexture
	let fillVao: WebGLVertexArrayObject
	let lineVao: WebGLVertexArrayObject
	let fillCount = 0
	let lineCount = 0

	/** Starts a new picture of w x h units, after warp.reset(). */
	const begin = (w: number, h: number): void => {
		shapes = []
		ground = []
		width = w
		height = h
		fill = "#fff"
		stroke = null
		onGround = false
	}

	// Whether a shape reaching r units around (x, y) can show on the canvas
	const visible = (x: number, y: number, r: number): boolean => {
		const m = r + amplitude + 4
		return x + m > 0 && x - m < width && y + m > 0 && y - m < height
	}

	const store = (base: number[], disc: boolean): void => {
		const warped = new Float32Array(base.length)
		for (let k = 0; k < base.length; k += 2) {
			const q = warp.desform(base[k], base[k + 1])
			warped[k] = q.x
			warped[k + 1] = q.y
		}
		const shape = { base: new Float32Array(base), warped, fill, stroke, disc }
		if (onGround) ground.push(shape)
		else shapes.push(shape)
	}

	/** A disc, with the points of the warp's circle: stroked, its spokes show. */
	const circle = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		if (!visible(x, y, r)) return
		const cc = Math.floor(Math.max(8, r * Math.PI))
		const da = p.TAU / cc
		const base = [x, y]
		for (let i = 0; i < cc; i++) {
			base.push(x + Math.cos(da * i) * r, y + Math.sin(da * i) * r)
		}
		store(base, true)
	}

	const vline = (
		base: number[],
		x1: number,
		y1: number,
		x2: number,
		y2: number,
	): void => {
		const cc = Math.max(Math.floor(p.dist(x1, y1, x2, y2) * 0.2), 2)
		for (let i = 0; i < cc; i++) {
			const v = i / (cc - 1)
			base.push(p.lerp(x1, x2, v), p.lerp(y1, y2, v))
		}
	}

	/** A rectangle, with the points of the warp's vrect. */
	const vrect = (x: number, y: number, w: number, h: number): void => {
		if (!visible(x, y, Math.hypot(w, h) * 0.5)) return
		const x1 = x - w * 0.5
		const y1 = y - h * 0.5
		const x2 = x + w * 0.5
		const y2 = y + h * 0.5
		const base: number[] = []
		vline(base, x1, y1, x2, y1)
		vline(base, x2, y1, x2, y2)
		vline(base, x2, y2, x1, y2)
		vline(base, x1, y2, x1, y1)
		store(base, false)
	}

	// The warp's push (x, y) on each grid node, with both noise fields drifted to the phase
	const samplePush = (phase: number): Float32Array => {
		const { desAng, detAng, desDes, detDes } = warp.field()
		const ax = angleDrift * Math.sin(phase)
		const ay = angleDrift * (1 - Math.cos(phase))
		const lx = lengthDrift * Math.sin(phase)
		const ly = lengthDrift * (1 - Math.cos(phase))
		const out = new Float32Array(cols * rows * 2)
		let o = 0
		for (let j = 0; j < rows; j++) {
			const y = j * step - margin
			for (let i = 0; i < cols; i++) {
				const x = i * step - margin
				const ang =
					simplexNoise(desAng + x * detAng + ax, desAng + y * detAng + ay) *
					p.TAU *
					2
				const des =
					simplexNoise(desDes + x * detDes + lx, desDes + y * detDes + ly) *
					amplitude
				out[o++] = Math.cos(ang) * des
				out[o++] = Math.sin(ang) * des
			}
		}
		return out
	}

	const created = <T>(value: T | null): T => {
		if (!value) throw new Error("WebGL object creation failed")
		return value
	}

	// A vertex array of (base, warped, color) points for the ground program
	const groundVao = (
		context: WebGL2RenderingContext,
		points: number[],
		colors: number[],
	): WebGLVertexArrayObject => {
		const vao = created(context.createVertexArray())
		context.bindVertexArray(vao)
		const attribute = (
			buffer: WebGLBuffer,
			name: string,
			size: number,
			type: number,
			stride: number,
			offset: number,
		): void => {
			const location = context.getAttribLocation(program, name)
			context.bindBuffer(context.ARRAY_BUFFER, buffer)
			context.enableVertexAttribArray(location)
			context.vertexAttribPointer(
				location,
				size,
				type,
				type === context.UNSIGNED_BYTE,
				stride,
				offset,
			)
		}
		const pointBuffer = created(context.createBuffer())
		context.bindBuffer(context.ARRAY_BUFFER, pointBuffer)
		context.bufferData(
			context.ARRAY_BUFFER,
			new Float32Array(points),
			context.STATIC_DRAW,
		)
		attribute(pointBuffer, "base", 2, context.FLOAT, 16, 0)
		attribute(pointBuffer, "warped", 2, context.FLOAT, 16, 8)
		const colorBuffer = created(context.createBuffer())
		context.bindBuffer(context.ARRAY_BUFFER, colorBuffer)
		context.bufferData(
			context.ARRAY_BUFFER,
			new Uint8Array(colors),
			context.STATIC_DRAW,
		)
		attribute(colorBuffer, "color", 4, context.UNSIGNED_BYTE, 0, 0)
		context.bindVertexArray(null)
		return vao
	}

	// The ground as triangles (fans from each shape's first point) and outline segments
	const buildGround = (): void => {
		if (ground.length === 0) return
		if (!gl) {
			const canvas = document.createElement("canvas")
			gl = created(
				canvas.getContext("webgl2", {
					antialias: true,
					premultipliedAlpha: true,
				}),
			)
			program = linkProgram(gl, GROUND_VERTEX, GROUND_FRAGMENT)
			texture = created(gl.createTexture())
		}
		const rgba = new Map<string, number[]>()
		const channels = (css: string): number[] => {
			let c = rgba.get(css)
			if (!c) {
				const color = p.color(css)
				c = [p.red(color), p.green(color), p.blue(color), p.alpha(color)]
				rgba.set(css, c)
			}
			return c
		}
		const fillPoints: number[] = []
		const fillColors: number[] = []
		const linePoints: number[] = []
		const lineColors: number[] = []
		const vertex = (s: WarpShape, k: number, out: number[]): void => {
			out.push(s.base[k], s.base[k + 1], s.warped[k], s.warped[k + 1])
		}
		for (const s of ground) {
			const n = s.base.length
			const start = s.disc ? 2 : 0
			const hub = s.disc ? 0 : start
			const fc = channels(s.fill)
			for (let k = start; k < n; k += 2) {
				const next = k + 2 < n ? k + 2 : start
				vertex(s, hub, fillPoints)
				vertex(s, k, fillPoints)
				vertex(s, next, fillPoints)
				fillColors.push(...fc, ...fc, ...fc)
			}
			if (!s.stroke) continue
			const sc = channels(s.stroke)
			for (let k = start; k < n; k += 2) {
				const next = k + 2 < n ? k + 2 : start
				vertex(s, k, linePoints)
				vertex(s, next, linePoints)
				lineColors.push(...sc, ...sc)
				if (!s.disc) continue
				vertex(s, 0, linePoints)
				vertex(s, k, linePoints)
				lineColors.push(...sc, ...sc)
			}
		}
		fillVao = groundVao(gl, fillPoints, fillColors)
		lineVao = groundVao(gl, linePoints, lineColors)
		fillCount = fillPoints.length / 4
		lineCount = linePoints.length / 4
	}

	/** Samples the warp at time 0 on the grid, once every shape is stored. */
	const finish = (): void => {
		cols = Math.ceil((width + 2 * margin) / step) + 1
		rows = Math.ceil((height + 2 * margin) / step) + 1
		push0 = samplePush(0)
		delta = new Float32Array(push0.length)
		buildGround()
	}

	// Draws the ground on its canvas, the size of ctx's, and copies it onto ctx
	const drawGround = (ctx: CanvasRenderingContext2D, unit: number): void => {
		if (!gl || ground.length === 0) return
		const canvas = gl.canvas as HTMLCanvasElement
		if (canvas.width !== ctx.canvas.width) canvas.width = ctx.canvas.width
		if (canvas.height !== ctx.canvas.height) canvas.height = ctx.canvas.height
		gl.viewport(0, 0, canvas.width, canvas.height)
		gl.clearColor(0, 0, 0, 0)
		gl.clear(gl.COLOR_BUFFER_BIT)
		gl.enable(gl.BLEND)
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
		gl.useProgram(program)
		gl.activeTexture(gl.TEXTURE0)
		gl.bindTexture(gl.TEXTURE_2D, texture)
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
		gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
		gl.texImage2D(
			gl.TEXTURE_2D,
			0,
			gl.RG32F,
			cols,
			rows,
			0,
			gl.RG,
			gl.FLOAT,
			delta,
		)
		const uniform = (name: string) =>
			gl?.getUniformLocation(program, name) ?? null
		gl.uniform1i(uniform("delta"), 0)
		gl.uniform2f(uniform("grid"), cols, rows)
		gl.uniform1f(uniform("step"), step)
		gl.uniform1f(uniform("margin"), margin)
		// The ground canvas has the pixels of ctx's canvas: units map to them through unit and
		// the pixel density
		gl.uniform1f(uniform("unit"), unit * p.pixelDensity())
		gl.uniform2f(uniform("resolution"), canvas.width, canvas.height)
		gl.uniform1f(uniform("alpha"), 1)
		gl.bindVertexArray(fillVao)
		gl.drawArrays(gl.TRIANGLES, 0, fillCount)
		// Outlines are one pixel wide: thinner ones, one unit wide, are faded to match
		gl.uniform1f(uniform("alpha"), Math.min(1, unit * p.pixelDensity()))
		gl.bindVertexArray(lineVao)
		gl.drawArrays(gl.LINES, 0, lineCount)
		gl.bindVertexArray(null)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(canvas, 0, 0)
	}

	/** Draws every shape at the loop phase, in units scaled by unit, over the background. */
	const draw = (
		ctx: CanvasRenderingContext2D,
		unit: number,
		phase: number,
		background: string,
	): void => {
		const push = samplePush(phase)
		for (let k = 0; k < push.length; k++) delta[k] = push[k] - push0[k]

		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.fillStyle = background
		ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height)
		drawGround(ctx, unit)
		ctx.setTransform(unit, 0, 0, unit, 0, 0)
		ctx.lineWidth = 1
		const maxI = cols - 1.001
		const maxJ = rows - 1.001
		// Where the moving warp puts point k of a shape: its place at time 0, plus the change of
		// the push, interpolated on the grid
		let px = 0
		let py = 0
		const place = (s: WarpShape, k: number): void => {
			const gi = Math.min(Math.max((s.base[k] + margin) / step, 0), maxI)
			const gj = Math.min(Math.max((s.base[k + 1] + margin) / step, 0), maxJ)
			const i = gi | 0
			const j = gj | 0
			const fx = gi - i
			const fy = gj - j
			const a = (j * cols + i) * 2
			const b = a + cols * 2
			const w00 = (1 - fx) * (1 - fy)
			const w10 = fx * (1 - fy)
			const w01 = (1 - fx) * fy
			const w11 = fx * fy
			px =
				s.warped[k] +
				delta[a] * w00 +
				delta[a + 2] * w10 +
				delta[b] * w01 +
				delta[b + 2] * w11
			py =
				s.warped[k + 1] +
				delta[a + 1] * w00 +
				delta[a + 3] * w10 +
				delta[b + 1] * w01 +
				delta[b + 3] * w11
		}
		const rim = new Float32Array(4096)
		for (const s of shapes) {
			const n = s.base.length
			const start = s.disc ? 2 : 0
			let points = rim
			if (n > points.length) points = new Float32Array(n)
			for (let k = 0; k < n; k += 2) {
				place(s, k)
				points[k] = px
				points[k + 1] = py
			}
			ctx.beginPath()
			ctx.moveTo(points[start], points[start + 1])
			for (let k = start + 2; k < n; k += 2)
				ctx.lineTo(points[k], points[k + 1])
			ctx.closePath()
			ctx.fillStyle = s.fill
			ctx.fill()
			if (!s.stroke) continue
			// A disc is a fan of triangles, each stroked: its spokes show
			if (s.disc) {
				for (let k = 2; k < n; k += 2) {
					ctx.moveTo(points[0], points[1])
					ctx.lineTo(points[k], points[k + 1])
				}
			}
			ctx.strokeStyle = s.stroke
			ctx.stroke()
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	return {
		begin,
		/** Fill of the shapes stored next. */
		setFill: (color: string): void => {
			fill = color
		},
		/** Stroke of the shapes stored next, or null for none. */
		setStroke: (color: string | null): void => {
			stroke = color
		},
		/** Whether the shapes stored next are the ground (see createMovingWarp). */
		setGround: (value: boolean): void => {
			onGround = value
		},
		circle,
		vrect,
		finish,
		draw,
	}
}
