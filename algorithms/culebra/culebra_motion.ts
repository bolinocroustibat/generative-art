import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	linkProgram,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of culebra: the same grid, translucent rectangles and shadowed cells. The dots
// of the grid breathe, their sizes read from noise sampled along a circle, and a wave travels
// along each snake from its head to its tail, one wavelength per loop. The snakes are drawn with
// WebGL instancing, one disc per instance, moved in the vertex shader. At time 0 it is the
// still's picture; it loops.

// Drawn in a 960 x 960 space, scaled and centered on the canvas.
const SPACE_W: number = 960
const SPACE_H: number = 960
const DOT_SIZE = 0.2
// Radius of the noise circle for the dot sizes, in noise units
const BREATH = 0.6
// Number of discs over which a snake's wave grows from still (at the head) to full
const EASE_DISCS = 15

// Floats per disc: origin (2), cos and sin of the turn (2), disc index, wave amplitude, wave
// angle and ease (4), inner and outer radius, inner and outer alpha (4), color (3)
const STRIDE = 15

const VERTEX = `#version 300 es
in vec2 aCorner;
in vec4 aPlace;
in vec4 aWave;
in vec4 aRing;
in vec3 aColor;
uniform float uPhase;
uniform vec2 uSize;
uniform vec2 uOffset;
uniform float uScale;
out vec2 vLocal;
out vec4 vRing;
out vec3 vColor;
void main() {
	float s0 = sin(aWave.z);
	float dx = aWave.y * (s0 + aWave.w * (sin(aWave.z - uPhase) - s0));
	vec2 c = vec2(dx, -aWave.x);
	vec2 turned = vec2(aPlace.z * c.x - aPlace.w * c.y, aPlace.w * c.x + aPlace.z * c.y);
	vLocal = aCorner * (aRing.y + 1.5 / uScale);
	vec2 px = uOffset + (aPlace.xy + turned + vLocal) * uScale;
	gl_Position = vec4(px.x / uSize.x * 2.0 - 1.0, 1.0 - px.y / uSize.y * 2.0, 0.0, 1.0);
	vRing = aRing;
	vColor = aColor;
}`

// A disc, or a ring whose alpha fades from its inner to its outer radius, premultiplied
const FRAGMENT = `#version 300 es
precision highp float;
in vec2 vLocal;
in vec4 vRing;
in vec3 vColor;
uniform float uScale;
out vec4 outColor;
void main() {
	float d = length(vLocal) * uScale;
	float r1 = vRing.x * uScale;
	float r2 = vRing.y * uScale;
	float cover = clamp(r2 - d + 0.5, 0.0, 1.0);
	if (r1 > 0.0) cover *= clamp(d - r1 + 0.5, 0.0, 1.0);
	float t = r2 > r1 ? clamp((d - r1) / (r2 - r1), 0.0, 1.0) : 0.0;
	float a = mix(vRing.z, vRing.w, t) * cover;
	if (a <= 0.0) discard;
	outColor = vec4(vColor * a, a);
}`

type Dot = {
	x: number
	y: number
	nx: number
	ny: number
	col: p5.Color
}

type Snakes = {
	program: WebGLProgram
	vao: WebGLVertexArrayObject
	instances: WebGLBuffer
	count: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let dots: Dot[] = []
	let layers: (() => void)[] = []
	let discs: number[] = []
	let snakes: Snakes | null = null
	const grid = 80

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, p.pow(v % 1, 1.1))
	}

	const withAlpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	// A disc or ring of a snake, in the 960 space around the snake's origin
	const addDisc = (
		ox: number,
		oy: number,
		angle: number,
		j: number,
		amp: number,
		waveAngle: number,
		ease: number,
		r1: number,
		r2: number,
		a1: number,
		a2: number,
		c: p5.Color,
	): void => {
		if (r2 <= 0) return
		discs.push(
			ox,
			oy,
			Math.cos(angle),
			Math.sin(angle),
			j,
			amp,
			waveAngle,
			ease,
			r1,
			r2,
			a1 / 255,
			a2 / 255,
			p.red(c) / 255,
			p.green(c) / 255,
			p.blue(c) / 255,
		)
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		dots = []
		layers = []
		discs = []

		const des = p.random(1000)
		const det = p.random(0.001)
		const cw = p.floor(SPACE_W / grid)
		const ch = SPACE_W === SPACE_H ? cw : p.floor(SPACE_H / grid) + 1

		// Grid of cells with a small dot in each
		for (let j = 1; j < ch - 1; j++) {
			for (let i = 1; i < cw - 1; i++) {
				dots.push({
					x: i * grid,
					y: j * grid,
					nx: des + i * grid * det,
					ny: des + j * grid * det,
					col: rcol(),
				})
			}
		}

		const sca = SPACE_W / 960
		const count = p.max(cw, ch)

		// Translucent rectangles with a color gradient
		for (let i = 0; i < count; i++) {
			const ww = p.floor(p.random(1, cw * 0.5))
			const hh = p.floor(p.random(1, ch * 0.5))
			const xx = p.floor(p.random(1, cw - ww))
			const yy = p.floor(p.random(1, ch - hh))
			const c1 = withAlpha(rcol(), p.random(255) * p.random(1))
			const c2 = withAlpha(rcol(), p.random(255) * p.random(1))
			const altCol = p.random(1) < 0.5
			layers.push(() => {
				p.beginShape()
				p.fill(c1)
				p.vertex(xx * grid, yy * grid)
				if (altCol) p.fill(c2)
				p.vertex((xx + ww) * grid, yy * grid)
				p.fill(c2)
				p.vertex((xx + ww) * grid, (yy + hh) * grid)
				if (altCol) p.fill(c1)
				p.vertex(xx * grid, (yy + hh) * grid)
				p.endShape(p.CLOSE)
			})
		}

		// Solid cells casting a fading diagonal shadow
		for (let j = 0; j < count; j++) {
			const xx = p.floor(p.random(1, cw - 1)) * grid
			const yy = p.floor(p.random(1, ch - 1)) * grid
			p.random() // keeps the random sequence of an unused color pick
			const ms = grid * 0.5
			const cx = xx + ms
			const cy = yy + ms
			const dis = p.floor(p.random(2, 8))
			const col = rcol()
			const dy = -1
			const dx = p.random(1) < 0.5 ? 1 : -1
			const mirH = p.random(1) < 0.5 ? -1 : 1
			const mirV = p.random(1) < 0.5 ? -1 : 1
			const shadow = withAlpha(col, p.random(200))
			const clear = withAlpha(col, 0)
			const dark = p.color(0, p.random(20))
			const sx = xx + ms * p.random(-0.3, 0.3) * p.random(1)
			const sy = yy + ms * p.random(-0.3, 0.3) * p.random(1)
			const top = rcol()
			layers.push(() => {
				p.beginShape()
				p.fill(shadow)
				p.vertex(cx - ms * dx * mirH, cy - ms * dy * mirV)
				p.vertex(cx + ms * dx * mirH, cy + ms * dy * mirV)
				p.fill(clear)
				p.vertex(
					cx + ms * dx * mirH + ms * dis * mirH,
					cy + ms * dy * mirV + ms * dis * mirV,
				)
				p.vertex(
					cx - ms * dx * mirH + ms * dis * mirH,
					cy - ms * dy * mirV + ms * dis * mirV,
				)
				p.endShape(p.CLOSE)
				p.fill(dark)
				p.rect(sx, sy, grid, grid)
				p.fill(top)
				p.rect(xx, yy, grid, grid)
			})
		}

		// Wiggling snakes rising from glowing heads, stored as discs around their origins
		for (let i = 0; i < 60 * sca; i++) {
			let xx = SPACE_W * p.random(-0.5, 0.5) * p.random(0.4, 1)
			let yy = SPACE_H * p.random(-0.5, 0.5) * p.random(0.4, 1)
			const ss = 4 * p.floor(p.random(2, 16) * p.random(1)) * sca
			xx -= xx % grid
			yy -= yy % grid
			const ox = xx + SPACE_W * 0.5
			const oy = yy + SPACE_H * 0.5

			let angle = p.HALF_PI * p.floor(p.random(4))
			if (p.random(1) < 0.2) angle += p.random(p.TWO_PI)

			const head = rcol()
			addDisc(ox, oy, angle, 0, 0, 0, 0, 0, ss * 0.9, 255, 255, head)
			const glow = rcol()
			addDisc(ox, oy, angle, 0, 0, 0, 0, ss * 0.9, ss * 1.5, 100, 0, glow)

			const ic = p.random(colors.length)
			const dc = p.random(0.04) * p.random(1) * p.random(0.5, 1)
			const oscVel = p.random(p.random(0.1), 0.2) * p.random(0.5, 1)
			let oscAmp = p.random(p.random(0.5), p.random(1))
			const modAmp = p.random(p.random(0.97, 1), p.random(1, 1.03))
			const ddd = p.floor(p.random(50, 250) * p.random(1))

			for (let j = 0; j < ddd; j++) {
				oscAmp *= modAmp
				const alp = p.constrain(p.map(j, ddd * 0.9, ddd, 255, 0), 0, 255)
				const ease = Math.min(1, j / EASE_DISCS)
				const c = getColor(ic + dc * j)
				addDisc(
					ox,
					oy,
					angle,
					j,
					ss * oscAmp,
					j * oscVel,
					ease,
					0,
					ss * 0.5,
					alp,
					alp,
					c,
				)
			}
		}
		uploadSnakes()
	}

	const uploadSnakes = (): void => {
		const gl = p.drawingContext as WebGL2RenderingContext
		if (!snakes) {
			const program = linkProgram(gl, VERTEX, FRAGMENT)
			const vao = gl.createVertexArray()
			const corners = gl.createBuffer()
			const instances = gl.createBuffer()
			gl.bindVertexArray(vao)
			gl.bindBuffer(gl.ARRAY_BUFFER, corners)
			gl.bufferData(
				gl.ARRAY_BUFFER,
				new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
				gl.STATIC_DRAW,
			)
			const corner = gl.getAttribLocation(program, "aCorner")
			gl.enableVertexAttribArray(corner)
			gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0)
			gl.vertexAttribDivisor(corner, 0)
			gl.bindBuffer(gl.ARRAY_BUFFER, instances)
			const attribute = (name: string, size: number, offset: number): void => {
				const location = gl.getAttribLocation(program, name)
				gl.enableVertexAttribArray(location)
				gl.vertexAttribPointer(
					location,
					size,
					gl.FLOAT,
					false,
					STRIDE * 4,
					offset * 4,
				)
				gl.vertexAttribDivisor(location, 1)
			}
			attribute("aPlace", 4, 0)
			attribute("aWave", 4, 4)
			attribute("aRing", 4, 8)
			attribute("aColor", 3, 12)
			gl.bindVertexArray(null)
			snakes = { program, vao, instances, count: 0 }
		}
		gl.bindBuffer(gl.ARRAY_BUFFER, snakes.instances)
		gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(discs), gl.STATIC_DRAW)
		gl.bindBuffer(gl.ARRAY_BUFFER, null)
		snakes.count = discs.length / STRIDE
	}

	// Draws the snakes straight into the p5 WEBGL canvas, then hands the GL state back to p5
	const drawSnakes = (phase: number, k: number): void => {
		if (!snakes || snakes.count === 0) return
		const gl = p.drawingContext as WebGL2RenderingContext
		const previousProgram = gl.getParameter(gl.CURRENT_PROGRAM)
		gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)
		gl.disable(gl.DEPTH_TEST)
		gl.disable(gl.CULL_FACE)
		gl.enable(gl.BLEND)
		gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
		gl.useProgram(snakes.program)
		const uniform = (name: string): WebGLUniformLocation | null =>
			gl.getUniformLocation(snakes?.program as WebGLProgram, name)
		gl.uniform1f(uniform("uPhase"), phase)
		gl.uniform2f(uniform("uSize"), p.width, p.height)
		gl.uniform2f(
			uniform("uOffset"),
			p.width / 2 - (SPACE_W * k) / 2,
			p.height / 2 - (SPACE_H * k) / 2,
		)
		gl.uniform1f(uniform("uScale"), k)
		gl.bindVertexArray(snakes.vao)
		gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, snakes.count)
		gl.bindVertexArray(null)
		gl.useProgram(previousProgram)
		gl.enable(gl.DEPTH_TEST)
	}

	p.draw = (): void => {
		const phase = loopPhase(p)
		const bx = BREATH * Math.sin(phase)
		const bz = BREATH * (1 - Math.cos(phase))
		p.background(240)

		const k = p.min(p.width / SPACE_W, p.height / SPACE_H)
		p.push()
		p.translate(-(SPACE_W * k) / 2, -(SPACE_H * k) / 2)
		p.scale(k)

		p.stroke(230)
		for (const d of dots) {
			p.noFill()
			p.rect(d.x, d.y, grid, grid)
			p.fill(d.col)
			const size = grid * DOT_SIZE * p.noise(d.nx + bx, d.ny, bz)
			p.ellipse(d.x + grid * 0.5, d.y + grid * 0.5, size, size)
		}

		p.noStroke()
		for (const layer of layers) layer()
		p.pop()

		drawSnakes(phase, k)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "culebra_motion",
	})
}

new p5(sketch)
