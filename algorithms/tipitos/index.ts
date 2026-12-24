import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// Drawn in a 960 x 960 space, fitted to the canvas
const SPACE = 960
// Triangles per shape sent to the renderer
const BATCH = 6000

type Quad = { x: number; y: number; w: number; h: number }

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let fill: Rgb = [0, 0, 0]
	let batch: number[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		rgb = paletteToRgb(p, await getColorPalette())
		seed = p.floor(p.random(999999))
		generate()
	}

	const flush = (): void => {
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < batch.length; i += 5) {
			p.fill(batch[i + 2], batch[i + 3], batch[i + 4])
			p.vertex(batch[i], batch[i + 1])
		}
		p.endShape()
		batch = []
	}

	const push = (x: number, y: number, c: Rgb): void => {
		batch.push(x, y, c[0], c[1], c[2])
	}

	// Lopsided oval: (mw, mh) place its center inside the w x h box; its upper half
	// darkens a little more at every vertex
	const circle = (
		x: number,
		y: number,
		w: number,
		h: number,
		mw: number,
		mh: number,
	): void => {
		const res = Math.floor(Math.max(4, Math.PI * Math.max(w, h) * 0.4))
		const cx = x + w * mw
		const cy = y + h * mh
		const da = p.TWO_PI / res
		const ring: [number, number, Rgb][] = []
		for (let i = 0; i < res; i++) {
			const a = i * da
			let ww = w * mw
			let hh = h * mh
			if (a < p.HALF_PI || a > p.PI * 1.5) ww = w - ww
			if (a < p.PI) hh = h - hh
			else fill = [fill[0] * 0.98, fill[1] * 0.98, fill[2] * 0.98]
			ring.push([cx + Math.cos(a) * ww, cy + Math.sin(a) * hh, fill])
		}
		const center = ring[0][2]
		for (let i = 0; i < res; i++) {
			const a = ring[i]
			const b = ring[(i + 1) % res]
			push(cx, cy, center)
			push(a[0], a[1], a[2])
			push(b[0], b[1], b[2])
		}
		if (batch.length > BATCH * 15) flush()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#ACFF39")
		p.push()
		p.scale(p.min(p.width, p.height) / SPACE)
		p.translate(-SPACE / 2, -SPACE / 2)
		const gl = p.drawingContext as WebGL2RenderingContext
		gl.disable(gl.DEPTH_TEST)
		p.noStroke()

		// Recursive splits of the frame into four uneven quads
		const quads: Quad[] = [{ x: 5, y: 5, w: SPACE - 10, h: SPACE - 10 }]
		const detCol = p.random(0.001)
		const div = p.floor(p.random(20, 800))
		for (let i = 0; i < div; i++) {
			const q = quads[p.floor(p.random(quads.length * p.random(0.8, 1)))]
			const mw1 = q.w * p.random(0.4, 0.6)
			const mh1 = q.h * p.random(0.4, 0.6)
			const mw2 = q.w - mw1
			const mh2 = q.h - mh1
			quads.push({ x: q.x, y: q.y, w: mw1, h: mh1 })
			quads.push({ x: q.x + mw1, y: q.y, w: mw2, h: mh1 })
			quads.push({ x: q.x + mw1, y: q.y + mh1, w: mw2, h: mh2 })
			quads.push({ x: q.x, y: q.y + mh1, w: mw1, h: mh2 })
		}

		// A little creature per quad: body, head, eye white and two pupils
		const white: Rgb = [255, 255, 255]
		const black: Rgb = [0, 0, 0]
		const hp = 1 / 7
		for (const q of quads) {
			const cx = q.x + q.w * 0.5
			const cy = q.y + q.h * 0.5
			const r = (): number => p.random(0.1, 0.9)
			fill = white
			circle(
				q.x + q.w * 0.4,
				q.y + q.h * hp * 3.5,
				q.w * hp * 2,
				q.h * hp * 3,
				r(),
				r(),
			)
			const sca = Math.sqrt(q.w * q.h * 0.01)
			fill = gradientColor(rgb, p.noise(cx * detCol, cy * detCol, sca) * 5, 0.6)
			circle(
				q.x + q.w * hp,
				q.y + q.h * hp * 0.5,
				q.w * hp * 5,
				q.h * hp * 4,
				r(),
				r(),
			)
			fill = white
			circle(q.x + q.w * (0.5 - hp * 0.5), q.y, q.w * hp, q.h * hp, r(), r())
			fill = black
			circle(
				q.x + q.w * 0.4,
				q.y + q.h * hp * 3.5,
				q.w * hp * 0.25,
				q.h * hp * 3,
				r(),
				r(),
			)
			circle(
				q.x + q.w * 0.6,
				q.y + q.h * hp * 3.5,
				q.w * hp * 0.25,
				q.h * hp * 3,
				r(),
				r(),
			)
		}
		flush()
		gl.enable(gl.DEPTH_TEST)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tipitos",
	})
}

new p5(sketch)
