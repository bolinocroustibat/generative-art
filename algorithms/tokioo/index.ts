import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	linkProgram,
	multiplyMat4,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"
import {
	hexToRgb,
	perspectiveMat4,
	rotateXMat4,
	scaleMat4,
	translateMat4,
} from "../../helpers/pointBatch.ts"

// A city of subdivided blocks seen from a low tilted camera, with glowing window grids.
// Drawn in a 960 x 960 space (+Y down) through a perspective camera. Hundreds of thousands
// of quads, so they are batched and drawn with raw WebGL; blocks out of view are skipped.
const SPACE = 960

const vertexSource = `
attribute vec3 aPosition;
attribute vec4 aColor;
uniform mat4 uMatrix;
varying vec4 vColor;
void main() {
	gl_Position = uMatrix * vec4(aPosition, 1.0);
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

type GL = WebGLRenderingContext | WebGL2RenderingContext
type Rect = { x: number; y: number; w: number; h: number }

// Growable list of triangles: xyz positions and 0-255 RGBA colors
class Triangles {
	positions = new Float32Array(3 * 65536)
	colors = new Uint8Array(4 * 65536)
	count = 0

	private grow(): void {
		const positions = new Float32Array(this.positions.length * 2)
		positions.set(this.positions)
		this.positions = positions
		const colors = new Uint8Array(this.colors.length * 2)
		colors.set(this.colors)
		this.colors = colors
	}

	vertex(x: number, y: number, z: number, c: Rgb, a: number): void {
		if ((this.count + 1) * 3 > this.positions.length) this.grow()
		this.positions.set([x, y, z], this.count * 3)
		this.colors.set([c[0], c[1], c[2], a], this.count * 4)
		this.count++
	}

	// Quad from four corners, each with its color
	quad(v: number[][], c: Rgb[], a: number): void {
		for (const i of [0, 1, 2, 0, 2, 3])
			this.vertex(v[i][0], v[i][1], v[i][2], c[i], a)
	}
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgb: Rgb[] = []
	let program: WebGLProgram
	let buffers: WebGLBuffer[]

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		rgb = paletteToRgb(p, colors)
		const gl = p.drawingContext as GL
		program = linkProgram(gl, vertexSource, fragmentSource)
		buffers = [gl.createBuffer(), gl.createBuffer()]
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (v: number): Rgb => gradientColor(rgb, v, 0.4)

	const draw = (
		gl: GL,
		tris: Triangles,
		matrix: number[],
		additive: boolean,
	): void => {
		gl.useProgram(program)
		gl.uniformMatrix4fv(
			gl.getUniformLocation(program, "uMatrix"),
			false,
			matrix,
		)
		const attributes: [
			string,
			Float32Array | Uint8Array,
			number,
			number,
			boolean,
		][] = [
			[
				"aPosition",
				tris.positions.subarray(0, tris.count * 3),
				3,
				gl.FLOAT,
				false,
			],
			[
				"aColor",
				tris.colors.subarray(0, tris.count * 4),
				4,
				gl.UNSIGNED_BYTE,
				true,
			],
		]
		const locations = attributes.map(
			([name, data, size, type, normalized], i) => {
				const location = gl.getAttribLocation(program, name)
				gl.bindBuffer(gl.ARRAY_BUFFER, buffers[i])
				gl.bufferData(gl.ARRAY_BUFFER, data, gl.STREAM_DRAW)
				gl.enableVertexAttribArray(location)
				gl.vertexAttribPointer(location, size, type, normalized, 0, 0)
				return location
			},
		)
		gl.enable(gl.DEPTH_TEST)
		gl.depthFunc(gl.LEQUAL)
		gl.enable(gl.BLEND)
		if (additive) gl.blendFunc(gl.SRC_ALPHA, gl.ONE)
		else gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA)
		gl.drawArrays(gl.TRIANGLES, 0, tris.count)
		for (const location of locations) gl.disableVertexAttribArray(location)
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
	}

	const generate = (): void => {
		const fov = Math.PI / p.random(1.8, 2.1)
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getRandomColor(p, colors))

		// Camera: eye on the center axis at the default distance, perspective covering the canvas
		const aspect = p.width / p.height
		const fovy = aspect > 1 ? 2 * Math.atan(Math.tan(fov / 2) / aspect) : fov
		const eyeZ = SPACE / 2 / Math.tan(Math.PI / 6)
		const cameraZ = SPACE / 2 / Math.tan(fov / 2)
		const tilt = Math.PI * p.random(0.19, 0.23)
		const model = [
			translateMat4(SPACE / 2, SPACE / 2, 0),
			scaleMat4(4, 4, 4),
			translateMat4(-SPACE / 2, -SPACE / 2, 0),
			rotateXMat4(tilt),
			translateMat4(0, -100, -200),
		].reduce(multiplyMat4)
		const matrix = [
			perspectiveMat4(fovy, aspect, cameraZ / 10, cameraZ * 10),
			scaleMat4(1, -1, 1),
			translateMat4(-SPACE / 2, -SPACE / 2, -eyeZ),
			model,
		].reduce(multiplyMat4)

		// Lighting: half ambient, half from the viewer, using the tilted normal
		const cosT = Math.cos(tilt)
		const sinT = Math.sin(tilt)
		const lit = (c: Rgb, _nx: number, ny: number, nz: number): Rgb => {
			const ez = Math.abs(sinT * ny + cosT * nz)
			const k = 0.5 + 0.5 * ez
			return [
				Math.min(255, c[0] * k),
				Math.min(255, c[1] * k),
				Math.min(255, c[2] * k),
			]
		}

		const outside = (pts: number[][]): boolean => {
			const ndc = pts.map(([x, y, z]) => {
				const w = matrix[3] * x + matrix[7] * y + matrix[11] * z + matrix[15]
				if (w <= 0) return [0, 0, 9]
				return [
					(matrix[0] * x + matrix[4] * y + matrix[8] * z + matrix[12]) / w,
					(matrix[1] * x + matrix[5] * y + matrix[9] * z + matrix[13]) / w,
					0,
				]
			})
			if (ndc.every((v) => v[2] === 9)) return true
			const visible = ndc.filter((v) => v[2] === 0)
			if (visible.length < ndc.length) return false
			return (
				visible.every((v) => v[0] < -1.05) ||
				visible.every((v) => v[0] > 1.05) ||
				visible.every((v) => v[1] < -1.05) ||
				visible.every((v) => v[1] > 1.05)
			)
		}

		const bb = -40
		const W = SPACE
		const H = SPACE
		const rects: Rect[] = [
			{ x: bb, y: bb - H - bb * 2, w: W - bb * 2, h: H - bb * 2 },
			{ x: bb - W - bb * 2, y: bb - H - bb * 2, w: W - bb * 2, h: H - bb * 2 },
			{ x: bb + W - bb * 2, y: bb - H - bb * 2, w: W - bb * 2, h: H - bb * 2 },
			{ x: bb, y: bb, w: W - bb * 2, h: H - bb * 2 },
		]

		const detCol = p.random(0.01)
		const sub = Math.trunc(p.random(400, 600) * 30)
		for (let i = 0; i < sub; i++) {
			const ind = Math.trunc(
				p.random(rects.length) * p.random(p.random(0.5), 1),
			)
			const r = rects[ind]
			let hor = true
			if (r.w / 2 > r.h) hor = true
			if (r.h / 2 > r.w) hor = false
			if (hor) {
				const w = r.w * p.random(0.4, 0.6)
				rects.push(
					{ x: r.x, y: r.y, w, h: r.h },
					{ x: r.x + w, y: r.y, w: r.w - w, h: r.h },
				)
			} else {
				const h = r.h * p.random(0.4, 0.6)
				rects.push(
					{ x: r.x, y: r.y, w: r.w, h },
					{ x: r.x, y: r.y + h, w: r.w, h: r.h - h },
				)
			}
			rects.splice(ind, 1)
		}

		const solid = new Triangles()
		const glow = new Triangles()
		const dark: Rgb = hexToRgb("#222C4B")
		const darker: Rgb = [dark[0] * 0.7, dark[1] * 0.7, dark[2] * 0.7]

		// Window grid on a wall: cells along u and v (unit vectors in world space) around a center
		const grid = (
			center: number[],
			u: number[],
			v: number[],
			normal: number[],
			w: number,
			h: number,
			visible: boolean,
		): void => {
			const cw = 10
			const ch = 10
			const ww = w / cw
			const hh = h / ch
			const mw = Math.min(1, p.random(0.75, 1))
			const mh = Math.min(1, p.random(0.75, 1))
			const gridDet = p.random(0.01)
			const desCol = p.random(1000)
			const des = p.random(1) < 0.5
			if (!visible) return
			for (let j = 0; j < ch; j++) {
				let cc = cw
				let desx = 0
				if (des) {
					desx = j % 2
					cc = cw - Math.trunc(desx)
					desx *= 0.5
				}
				for (let i = 0; i < cc; i++) {
					const xx = ww * (desx + i - cw * 0.5 + (1 - mw) * 0.5)
					const yy = hh * (j - ch * 0.5) + (1 - mh) * 0.5
					const col = lit(
						getColor(
							p.noise(desCol + xx * gridDet, desCol + yy * gridDet) *
								rgb.length *
								2,
						),
						normal[0],
						normal[1],
						normal[2],
					)
					const a = p.random(255)
					const corner = (du: number, dv: number): number[] => [
						center[0] + u[0] * du + v[0] * dv,
						center[1] + u[1] * du + v[1] * dv,
						center[2] + u[2] * du + v[2] * dv,
					]
					glow.quad(
						[
							corner(xx, yy),
							corner(xx + ww * mw, yy),
							corner(xx + ww * mw, yy + hh * mh),
							corner(xx, yy + hh * mh),
						],
						[col, col, col, col],
						a,
					)
				}
			}
		}

		// One block: dark roof, a front wall fading to its color, and window grids on three walls
		const build = (r: Rect, neon: boolean, base: number): number => {
			const hh = Math.min(r.w, r.h) * p.random(p.random(0.6, 1))
			const xx = r.x + r.w * 0.5
			const yy = r.y + r.h * 0.5
			const zz = base + hh * 0.5
			const visible = !outside([
				[r.x, r.y, base],
				[r.x + r.w, r.y, base],
				[r.x, r.y + r.h, base],
				[r.x + r.w, r.y + r.h, base],
				[r.x, r.y, base + hh],
				[r.x + r.w, r.y, base + hh],
				[r.x, r.y + r.h, base + hh],
				[r.x + r.w, r.y + r.h, base + hh],
			])
			const noi = p.noise(xx * detCol, yy * detCol)
			const col = neon ? dark : getColor(rgb.length * noi * 2)
			const mw = r.w * 0.5
			const mh = r.h * 0.5
			const md = hh * 0.5
			if (visible) {
				const top = lit(darker, 0, 0, 1)
				solid.quad(
					[
						[xx - mw, yy - mh, zz + md],
						[xx + mw, yy - mh, zz + md],
						[xx + mw, yy + mh, zz + md],
						[xx - mw, yy + mh, zz + md],
					],
					[top, top, top, top],
					255,
				)
				const s1 = lit(darker, 0, -1, 0)
				const s2 = lit(col, 0, -1, 0)
				solid.quad(
					[
						[xx + mw, yy - mh, zz + md],
						[xx - mw, yy - mh, zz + md],
						[xx - mw, yy - mh, zz - md],
						[xx + mw, yy - mh, zz - md],
					],
					[s1, s1, s2, s2],
					255,
				)
			}
			grid([xx, yy + mh, zz], [1, 0, 0], [0, 0, 1], [0, 1, 0], r.w, hh, visible)
			grid(
				[xx - mw - 0.01, yy, zz],
				[0, 1, 0],
				[0, 0, 1],
				[-1, 0, 0],
				r.h,
				hh,
				visible,
			)
			grid(
				[xx + mw + 0.01, yy, zz],
				[0, 1, 0],
				[0, 0, 1],
				[1, 0, 0],
				r.h,
				hh,
				visible,
			)
			return hh
		}

		for (const r of rects) {
			r.w -= 0.4
			r.h -= 0.4
			let base = build(r, false, 0)
			// Smaller neon blocks stacked on top
			for (let j = 0; j < 4; j++) {
				if (p.random(1) < 0.2) {
					const mw = p.random(p.random(0.2, 0.7), 1)
					const mh = p.random(p.random(0.2, 0.7), 1)
					r.x += r.w * (1 - mw) * p.random(1)
					r.y += r.h * (1 - mh) * p.random(1)
					r.w *= mw
					r.h *= mh
					base += build(r, true, base)
				}
			}
		}

		const gl = p.drawingContext as GL
		gl.clear(gl.DEPTH_BUFFER_BIT)
		draw(gl, solid, matrix, false)
		draw(gl, glow, matrix, true)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tokioo",
	})
}

new p5(sketch)
