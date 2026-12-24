import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 1920 x 1080 space, scaled and centered on the canvas.
const SPACE_W: number = 1920
const SPACE_H: number = 1080
const DOT_SIZE = 0.1

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(240)

		const k = p.min(p.width / SPACE_W, p.height / SPACE_H)
		p.push()
		p.translate(-(SPACE_W * k) / 2, -(SPACE_H * k) / 2)
		p.scale(k)

		const des = p.random(1000)
		const det = p.random(0.001)
		const grid = 80
		const cw = p.floor(SPACE_W / grid)
		const ch = SPACE_W === SPACE_H ? cw : p.floor(SPACE_H / grid) + 1

		// Grid of cells with a small dot in each
		p.stroke(230)
		for (let j = 1; j < ch - 1; j++) {
			for (let i = 1; i < cw - 1; i++) {
				p.noFill()
				const x = i * grid
				const y = j * grid
				p.rect(x, y, grid, grid)
				p.fill(rcol())
				const noi = p.noise(des + x * det, des + y * det)
				const d = grid * DOT_SIZE * noi
				p.ellipse((i + 0.5) * grid, (j + 0.5) * grid, d, d)
			}
		}

		const sca = SPACE_W / 960
		const count = p.max(cw, ch)

		// Translucent rectangles with a color gradient
		p.noStroke()
		for (let i = 0; i < count; i++) {
			const ww = p.floor(p.random(1, cw * 0.5))
			const hh = p.floor(p.random(1, ch * 0.5))
			const xx = p.floor(p.random(1, cw - ww))
			const yy = p.floor(p.random(1, ch - hh))
			const c1 = withAlpha(rcol(), p.random(255) * p.random(1))
			const c2 = withAlpha(rcol(), p.random(255) * p.random(1))
			const altCol = p.random(1) < 0.5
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

			p.beginShape()
			p.fill(withAlpha(col, p.random(200)))
			p.vertex(cx - ms * dx * mirH, cy - ms * dy * mirV)
			p.vertex(cx + ms * dx * mirH, cy + ms * dy * mirV)
			p.fill(withAlpha(col, 0))
			p.vertex(
				cx + ms * dx * mirH + ms * dis * mirH,
				cy + ms * dy * mirV + ms * dis * mirV,
			)
			p.vertex(
				cx - ms * dx * mirH + ms * dis * mirH,
				cy - ms * dy * mirV + ms * dis * mirV,
			)
			p.endShape(p.CLOSE)

			p.fill(0, p.random(20))
			p.rect(
				xx + ms * p.random(-0.3, 0.3) * p.random(1),
				yy + ms * p.random(-0.3, 0.3) * p.random(1),
				grid,
				grid,
			)
			p.fill(rcol())
			p.rect(xx, yy, grid, grid)
		}

		// Wiggling snakes rising from glowing heads
		p.translate(SPACE_W * 0.5, SPACE_H * 0.5)
		for (let i = 0; i < 60 * sca; i++) {
			let xx = SPACE_W * p.random(-0.5, 0.5) * p.random(0.4, 1)
			let yy = SPACE_H * p.random(-0.5, 0.5) * p.random(0.4, 1)
			const ss = 4 * p.floor(p.random(2, 16) * p.random(1)) * sca
			xx -= xx % grid
			yy -= yy % grid

			p.push()
			p.translate(xx, yy)
			p.rotate(p.HALF_PI * p.floor(p.random(4)))
			if (p.random(1) < 0.2) p.rotate(p.random(p.TWO_PI))

			p.fill(rcol())
			p.ellipse(0, 0, ss * 1.8, ss * 1.8)
			arc2(0, 0, ss * 1.8, ss * 3, 0, p.TWO_PI, rcol(), 100, 0)

			const ic = p.random(colors.length)
			const dc = p.random(0.04) * p.random(1) * p.random(0.5, 1)
			const oscVel = p.random(p.random(0.1), 0.2) * p.random(0.5, 1)
			let oscAmp = p.random(p.random(0.5), p.random(1))
			const modAmp = p.random(p.random(0.97, 1), p.random(1, 1.03))
			const ddd = p.floor(p.random(50, 250) * p.random(1))

			for (let j = 0; j < ddd; j++) {
				oscAmp *= modAmp
				const dx = p.sin(j * oscVel) * ss * oscAmp
				const alp = p.constrain(p.map(j, ddd * 0.9, ddd, 255, 0), 0, 255)
				p.fill(withAlpha(getColor(ic + dc * j), alp))
				p.ellipse(dx, -j, ss, ss)
			}
			p.pop()
		}
		p.pop()
	}

	// A ring fading from alp1 at diameter s1 to alp2 at diameter s2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		col: p5.Color,
		alp1: number,
		alp2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = p.floor(p.max(2, p.PI * p.max(s1, s2) * 0.25))
		const inner = withAlpha(col, alp1)
		const outer = withAlpha(col, alp2)
		p.beginShape(p.QUADS)
		for (let i = 0; i < cc; i++) {
			const ang1 = p.map(i, 0, cc, a1, a2)
			const ang2 = p.map(i + 1, 0, cc, a1, a2)
			p.fill(inner)
			p.vertex(x + p.cos(ang1) * r1, y + p.sin(ang1) * r1)
			p.vertex(x + p.cos(ang2) * r1, y + p.sin(ang2) * r1)
			p.fill(outer)
			p.vertex(x + p.cos(ang2) * r2, y + p.sin(ang2) * r2)
			p.vertex(x + p.cos(ang1) * r2, y + p.sin(ang1) * r2)
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "culebra02_169",
	})
}

new p5(sketch)
