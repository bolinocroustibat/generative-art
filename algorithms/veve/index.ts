import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960

const vertexSource = `
attribute vec2 aPosition;
attribute vec4 aColor;
varying vec4 vColor;
void main() {
	gl_Position = vec4(aPosition, 0.0, 1.0);
	vColor = aColor;
}
`

const fragmentSource = `
precision mediump float;
varying vec4 vColor;
void main() {
	gl_FragColor = vColor;
}
`

type Point = { x: number; y: number; z: number }

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let program: WebGLProgram
	let desDes = 0
	let detDes = 0
	let positions: number[] = []
	let vertexColors: number[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		rgb = paletteToRgb(p, await getColorPalette())
		program = linkProgram(
			p.drawingContext as WebGL2RenderingContext,
			vertexSource,
			fragmentSource,
		)
		seed = p.floor(p.random(999999))
		generate()
	}

	const def = (x: number, y: number): [number, number] => [
		x + (p.noise(desDes + detDes * x, desDes + detDes * y, 999) * 2 - 1) * 12,
		y + (p.noise(desDes + detDes * x, desDes + detDes * y, 111) * 2 - 1) * 12,
	]

	// Quad from four corners in the 960 space, two colors with alpha in 0-255
	const quad = (
		corners: number[],
		c1: Rgb,
		a1: number,
		c2: Rgb,
		a2: number,
	): void => {
		const s = p.max(p.width, p.height) / SPACE
		const ox = (p.width - SPACE * s) / 2
		const oy = (p.height - SPACE * s) / 2
		const ndc = (k: number): [number, number] => [
			((ox + corners[k * 2] * s) / p.width) * 2 - 1,
			1 - ((oy + corners[k * 2 + 1] * s) / p.height) * 2,
		]
		const cols: [Rgb, number][] = [
			[c1, a1],
			[c1, a1],
			[c2, a2],
			[c2, a2],
		]
		for (const k of [0, 1, 2, 0, 2, 3]) {
			positions.push(...ndc(k))
			const [c, a] = cols[k]
			vertexColors.push(c[0] / 255, c[1] / 255, c[2] / 255, a / 255)
		}
	}

	// Fans of glowing strokes sweeping away from the segment (x1, y1) - (x2, y2)
	const lines = (x1: number, y1: number, x2: number, y2: number): void => {
		const n = rgb.length
		const dis = p.dist(x1, y1, x2, y2)
		const ang = Math.atan2(y2 - y1, x2 - x1)
		const seg = Math.trunc(dis * p.random(30, 40) * 0.6)
		const dc = p.random(n)
		const amp = p.random(0.1, 0.8) * p.random(1)
		const des = p.random(0.2) * p.random(1)
		const rad = dis * p.random(0.8, 3)
		const ampRot = p.random(1, p.random(1, 3))
		const h = Math.PI / 2
		const alp = 18
		for (let i = 0; i <= seg; i++) {
			const v = des + (i * amp) / seg
			const [xx, yy] = def(p.lerp(x1, x2, v), p.lerp(y1, y2, v))
			const ar = h * v * ampRot
			const r = rad * (1 - v) * (1 + Math.cos(v * p.TAU * 2) * 0.4)
			const str1 = Math.cos(v * p.TAU * 20) * 2 * 0.2
			const str2 = Math.cos(v * p.TAU * 20) * 2 * 0.3
			const col1 = gradientColor(rgb, dc + v * n, 0.3)
			const col2 = gradientColor(rgb, dc + v * n + 2, 0.3)
			const dx = Math.cos(ang - ar) * r
			const dy = Math.sin(ang - ar) * r
			const cm = Math.cos(ang - h)
			const sm = Math.sin(ang - h)
			const cp = Math.cos(ang + h)
			const sp = Math.sin(ang + h)
			quad(
				[
					xx + cm * str1,
					yy + sm * str1,
					xx + cp * str1,
					yy + sp * str1,
					xx + dx + cp * str2,
					yy + dy + sp * str2,
					xx + dx + cm * str2,
					yy + dy + sm * str2,
				],
				col1,
				alp,
				col2,
				alp * 0.6,
			)
			const xa = xx + Math.cos(v * p.TAU * 10)
			const ya = yy + Math.sin(v * p.TAU * 10)
			const xb = xx + Math.cos(ang + ar) * r
			const yb = yy + Math.sin(ang + ar) * r
			quad(
				[
					xa + cm * str1,
					ya + sm * str1,
					xa + cp * str1,
					ya + sp * str1,
					xb + cp * str2,
					yb + sp * str2,
					xb + cm * str2,
					yb + sm * str2,
				],
				col1,
				alp,
				col2,
				alp * 0.6,
			)
		}
	}

	// Grows a minimum spanning tree and draws some of its edges
	const connects = (points: Point[]): void => {
		const reached: Point[] = []
		const unreached = [...points]
		const ind = Math.floor(p.random(unreached.length))
		reached.push(unreached.splice(ind, 1)[0])
		while (unreached.length > 0) {
			let record = 10000
			let rIndex = 0
			let uIndex = 0
			for (let i = 0; i < reached.length; i++) {
				const v1 = reached[i]
				for (let j = 0; j < unreached.length; j++) {
					const v2 = unreached[j]
					const d = Math.hypot(v1.x - v2.x, v1.y - v2.y, v1.z - v2.z)
					if (d < record) {
						record = d
						rIndex = i
						uIndex = j
					}
				}
			}
			if (p.random(1) < 0.4) {
				const a = reached[rIndex]
				const b = unreached[uIndex]
				lines(a.x, a.y, b.x, b.y)
			}
			reached.push(unreached.splice(uIndex, 1)[0])
		}
	}

	const flush = (): void => {
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.useProgram(program)
		gl.disable(gl.DEPTH_TEST)
		gl.enable(gl.BLEND)
		gl.blendEquation(gl.FUNC_ADD)
		gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
		const buffers: WebGLBuffer[] = []
		const attributes: [string, number[], number][] = [
			["aPosition", positions, 2],
			["aColor", vertexColors, 4],
		]
		const locations: number[] = []
		for (const [name, data, size] of attributes) {
			const buffer = gl.createBuffer()
			buffers.push(buffer)
			const location = gl.getAttribLocation(program, name)
			locations.push(location)
			gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
			gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW)
			gl.enableVertexAttribArray(location)
			gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0)
		}
		gl.drawArrays(gl.TRIANGLES, 0, positions.length / 2)
		for (const location of locations) gl.disableVertexAttribArray(location)
		for (const buffer of buffers) gl.deleteBuffer(buffer)
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
		gl.enable(gl.DEPTH_TEST)
		positions = []
		vertexColors = []
	}

	const generate = (): void => {
		p.background(0)
		p.randomSeed(seed)
		p.noiseSeed(seed)
		detDes = p.random(0.01)
		desDes = p.random(10000)

		// A jittered grid pulled toward the center
		const points: Point[] = []
		const step = 0.125
		for (let jj = -2; jj <= 2; jj += step) {
			for (let ii = -2; ii <= 2; ii += step) {
				let cx = SPACE * (0.5 + ii * 0.21 + p.random(-0.12, 0.12))
				let cy = SPACE * (0.5 + jj * 0.21 + p.random(-0.12, 0.12))
				cx = p.lerp(
					cx,
					SPACE * 0.5,
					p.random(0.2, 1) * p.random(0.2, 1) * p.random(1.2) * p.random(1),
				)
				cy = p.lerp(
					cy,
					SPACE * 0.5,
					p.random(0.2, 1) * p.random(0.2, 1) * p.random(1.2) * p.random(1),
				)
				const sca = 0.8 + p.random(0.8, 1.4) * p.random(0.4, 1.2)
				points.push({ x: cx, y: cy, z: sca })
			}
		}
		connects(points)
		flush()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "veve",
	})
}

new p5(sketch)
