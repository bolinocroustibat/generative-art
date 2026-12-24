import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SPACE = 960
// Petal outlines are capped: past this count an ellipse looks the same
const MAX_PETAL_VERTICES = 120
const FLOWERS = 80
// Time spent drawing flowers per frame, in milliseconds
const FRAME_BUDGET = 40

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let detCol = 0
	let desCol = 0
	let flower = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const withAlpha = (c: p5.Color, alpha: number): p5.Color => {
		const col = p.color(c)
		col.setAlpha(alpha)
		return col
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[Math.floor(v % colors.length)])
		const c2 = p.color(colors[Math.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, v % 1)
	}

	// Ring between two circles, fading from alp1 on the first to alp2 on the second.
	// Leaves the fill at the outer color, like the shapes drawn right after expect.
	const ring = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = Math.trunc(Math.max(2, p.PI * (Math.max(s1, s2) * 0.1) ** 2))
		const c1 = withAlpha(col, alp1)
		const c2 = withAlpha(col, alp2)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < cc; i++) {
			const ang1 = p.map(i, 0, cc, 0, p.TWO_PI)
			const ang2 = p.map(i + 1, 0, cc, 0, p.TWO_PI)
			const quad: [number, number, p5.Color][] = [
				[x + Math.cos(ang1) * r1, y + Math.sin(ang1) * r1, c1],
				[x + Math.cos(ang2) * r1, y + Math.sin(ang2) * r1, c1],
				[x + Math.cos(ang2) * r2, y + Math.sin(ang2) * r2, c2],
				[x + Math.cos(ang1) * r2, y + Math.sin(ang1) * r2, c2],
			]
			for (const k of [0, 1, 2, 0, 2, 3]) {
				p.fill(quad[k][2])
				p.vertex(quad[k][0], quad[k][1])
			}
		}
		p.endShape()
		p.fill(c2)
	}

	// Ellipse whose color goes from c1 at its start angle to c2 halfway round and back
	const petal = (
		x: number,
		y: number,
		w: number,
		h: number,
		c1: p5.Color,
		c2: p5.Color,
	): void => {
		const rw = w * 0.5
		const rh = h * 0.5
		const cc = Math.min(
			MAX_PETAL_VERTICES,
			Math.trunc(w * h * p.TWO_PI * 0.025),
		)
		if (cc < 3) return
		const da = p.TWO_PI / cc
		const a = [p.red(c1), p.green(c1), p.blue(c1)]
		const b = [p.red(c2), p.green(c2), p.blue(c2)]
		const verts: number[][] = []
		for (let i = 0; i < cc; i++) {
			const t = Math.abs((i * 2) / (cc - 1) - 1)
			verts.push([
				x + Math.cos(da * i) * rw,
				y + Math.sin(da * i) * rh,
				a[0] + (b[0] - a[0]) * t,
				a[1] + (b[1] - a[1]) * t,
				a[2] + (b[2] - a[2]) * t,
			])
		}
		// Convex outline: a fan from the first vertex
		p.beginShape(p.TRIANGLES)
		for (let i = 1; i < cc - 1; i++) {
			for (const v of [verts[0], verts[i], verts[i + 1]]) {
				p.fill(v[2], v[3], v[4])
				p.vertex(v[0], v[1])
			}
		}
		p.endShape()
	}

	const applyFrame = (): void => {
		// Top-left origin, then the 960 space centered and scaled to cover the canvas
		const unit = Math.max(p.width, p.height) / SPACE
		p.translate(-p.width / 2, -p.height / 2)
		p.translate((p.width - SPACE * unit) / 2, (p.height - SPACE * unit) / 2)
		p.scale(unit)
	}

	// Flower of tilted petal rings
	const drawFlower = (): void => {
		let xx = p.random(SPACE)
		let yy = p.random(SPACE)
		xx -= xx % 40
		yy -= yy % 40

		const ss = p.random(20, p.random(60, 180) * p.random(0.5, 1.8)) * 2.2
		const ic =
			p.noise(desCol + xx * detCol, desCol + yy * detCol) * colors.length
		const mdc = p.random(0.3)
		const mdc2 = p.random(0.05, 0.2)

		const cc = Math.trunc(p.random(8, 20))
		const da = p.TWO_PI / cc
		const div = Math.trunc(p.random(6, 10))

		p.noStroke()
		const maxRot = p.random(0.1, 0.6) * p.random(1)

		p.push()
		p.rotateX(p.HALF_PI * p.random(-maxRot, maxRot))
		p.rotateY(p.HALF_PI * p.random(-maxRot, maxRot))
		const desZ = p.random(20, 140)
		for (let k = 0; k < div; k++) {
			p.push()
			p.translate(xx, yy, desZ + k * 8)
			p.rotateZ(p.random(p.TWO_PI))
			const mult = p.map(k, 0, div, 0.5, 0)
			const amp = p.random(0.3, p.random(0.4, 0.6))
			for (let j = 0; j < cc; j++) {
				p.rotateZ(da)
				p.push()
				p.rotateX(0.1)
				p.rotateZ(p.HALF_PI)
				const c1 = getColor(ic + p.random(mdc) + k * mdc2)
				const c2 = getColor(ic + p.random(mdc) + k * mdc2)
				petal(ss * 0.6 * mult, 0, ss * mult, ss * amp * mult, c1, c2)
				p.pop()
			}
			p.pop()
		}
		p.pop()
	}

	// Flowers are drawn over several frames: the first one writes depth, the others only test it
	p.draw = (): void => {
		const gl = p.drawingContext as WebGLRenderingContext
		if (flower >= FLOWERS) {
			if (p.isLooping()) {
				p.noLoop()
				if (gl.canvas instanceof HTMLCanvasElement)
					gl.canvas.dataset.done = "true"
			}
			return
		}
		p.push()
		applyFrame()
		gl.enable(gl.DEPTH_TEST)
		const start = performance.now()
		while (flower < FLOWERS && performance.now() - start < FRAME_BUDGET) {
			gl.depthMask(flower === 0)
			drawFlower()
			flower++
		}
		gl.depthMask(true)
		p.pop()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const gl = p.drawingContext as WebGLRenderingContext
		gl.depthMask(true)
		// The flat layers are drawn in order, without depth
		gl.disable(gl.DEPTH_TEST)

		p.background(getColor(p.random(colors.length)))
		p.push()
		applyFrame()

		// Grid of cells, a few filled, each with a dot at its center
		p.stroke(255, 20)
		for (let j = 0; j <= SPACE; j += 40) {
			for (let i = 0; i <= SPACE; i += 40) {
				p.noFill()
				if (p.random(1) < 0.08) p.fill(rcol())
				p.rect(i, j, 40, 40)
				p.fill(withAlpha(rcol(), p.random(255)))
				p.rect(i + 19, j + 19, 2, 2)
			}
		}

		p.noStroke()
		for (let i = 0; i < 50; i++) {
			let xx = p.random(SPACE)
			let yy = p.random(SPACE)
			const ss = p.random(120, 240) * p.random(0.5, 1.8)
			xx -= xx % 20
			yy -= yy % 20
			p.fill(withAlpha(rcol(), p.random(20, 180)))
			p.ellipse(xx, yy, ss, ss, 96)
			p.fill(rcol())
			p.ellipse(xx, yy, ss * 0.2, ss * 0.2, 96)
		}

		// Small halos; the discs inside keep the halo's transparent outer color
		p.noStroke()
		for (let i = 0; i < 110; i++) {
			let xx = p.random(SPACE)
			let yy = p.random(SPACE)
			const dd = 20
			const ss = p.random(12, 20)
			xx -= xx % dd
			yy -= yy % dd
			const s2 = p.random(ss - 2, ss * 2)
			const col = rcol()
			ring(xx, yy, ss - 2, s2, col, p.random(0, 50), 0)
			rcol()
			p.ellipse(xx, yy, ss - 2, ss - 2)
			rcol()
			p.ellipse(xx, yy, ss * 0.4, ss * 0.4)
		}

		detCol = p.random(0.0006, 0.001) * 4.2
		desCol = p.random(10000)

		flower = 0
		if (gl.canvas instanceof HTMLCanvasElement) gl.canvas.dataset.done = "false"
		p.loop()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pelalos",
	})
}

new p5(sketch)
