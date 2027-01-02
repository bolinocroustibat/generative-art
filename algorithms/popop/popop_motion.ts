import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of popop: the same grid of coloured tiles with white bars, fading corner
// triangles, rings and dots. Now and then a tile makes a whole slow flip about its vertical or
// horizontal axis, like a card turning over and back, a few tiles at a time. At time 0 it is the
// still's picture; it loops.

// About how many tiles flip over one loop, and how long a flip lasts (a quarter of the loop)
const FLIPS = 40
const WINDOW = Math.PI / 2

type Flip = { x: number; y: number; start: number; horizontal: boolean }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let picture: HTMLCanvasElement | null = null
	let size = 0
	let flips: Flip[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const withAlpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	// Draws the picture once on a WEBGL layer and stores it, then picks each tile's flip
	const build = (): void => {
		const g = p.createGraphics(p.width, p.height, p.WEBGL)
		g.pixelDensity(2)
		p.randomSeed(seed)
		g.background(255)

		g.push()
		g.translate(-p.width / 2, -p.height / 2)

		const unit = p.min(p.width, p.height) / 960
		const cc = p.floor(p.random(2, 33 * p.random(0.2, 1)))
		const ss = p.min(p.width, p.height) / cc
		const rr = ss * 0.5
		const bb = unit
		const cols = p.ceil(p.width / ss)
		const rows = p.ceil(p.height / ss)
		const ox = (p.width - cols * ss) * 0.5
		const oy = (p.height - rows * ss) * 0.5

		g.noStroke()
		g.rectMode(p.CENTER)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				const xx = ox + (i + 0.5) * ss
				const yy = oy + (j + 0.5) * ss
				p.random(1) // fill(255) on a 2% chance, overridden below
				g.fill(rcol())
				g.rect(xx, yy, ss - bb * 2, ss - bb * 2)
				g.noStroke()
				srect(g, xx, yy, ss, ss, -ss * 0.2, rcol(), 20, 0)
				g.fill(255)
				if (p.random(1) < 0.5) {
					if (p.random(1) < 0.5) g.rect(xx, yy, ss - bb * 2, bb)
					else g.rect(xx, yy, bb, ss - bb * 2)
				}

				if (p.random(1) < 0.6) {
					const left = p.random(1) < 0.5
					const first = p.random(1) < 0.5
					const options: [number, number][][] = [
						[
							[xx + rr, yy - rr],
							[xx - rr, yy - rr],
							[xx - rr, yy + rr],
						],
						[
							[xx + rr, yy - rr],
							[xx + rr, yy + rr],
							[xx - rr, yy + rr],
						],
						[
							[xx - rr, yy - rr],
							[xx - rr, yy + rr],
							[xx + rr, yy + rr],
						],
						[
							[xx - rr, yy - rr],
							[xx + rr, yy - rr],
							[xx + rr, yy + rr],
						],
					]
					const corners = options[(left ? 2 : 0) + (first ? 1 : 0)]
					g.beginShape()
					for (const [vx, vy] of corners) {
						g.fill(255, p.random(256))
						g.vertex(vx, vy)
					}
					g.endShape()
				}

				g.noFill()
				g.stroke(255)
				if (p.random(1) < 0.2) g.ellipse(xx, yy, ss, ss)
				if (p.random(1) < 0.2) g.ellipse(xx, yy, ss * 0.5, ss * 0.5)

				g.fill(255)
				g.ellipse(xx, yy, ss * 0.12, ss * 0.12)
				g.noStroke()
				arc2(g, xx, yy, ss * 0.12, ss * 0.4, 0, p.TAU, rcol(), 30, 0)
				g.fill(rcol())
				g.ellipse(xx, yy, ss * 0.02, ss * 0.02)

				const amp = 5
				const t = bb * amp
				g.fill(255)
				if (p.random(1) < 0.8)
					g.triangle(
						xx - rr,
						yy - rr,
						xx - rr + t,
						yy - rr,
						xx - rr,
						yy - rr + t,
					)
				if (p.random(1) < 0.8)
					g.triangle(
						xx + rr,
						yy - rr,
						xx + rr - t,
						yy - rr,
						xx + rr,
						yy - rr + t,
					)
				if (p.random(1) < 0.8)
					g.triangle(
						xx + rr,
						yy + rr,
						xx + rr - t,
						yy + rr,
						xx + rr,
						yy + rr - t,
					)
				if (p.random(1) < 0.8)
					g.triangle(
						xx - rr,
						yy + rr,
						xx - rr + t,
						yy + rr,
						xx - rr,
						yy + rr - t,
					)
			}
		}
		g.pop()

		// The picture at the canvas's size, and the tiles
		const canvas = document.createElement("canvas")
		canvas.width = p.width
		canvas.height = p.height
		const ctx = canvas.getContext("2d")
		ctx?.drawImage(g.elt as HTMLCanvasElement, 0, 0, p.width, p.height)
		g.remove()
		picture = canvas
		size = ss
		// Drawn after the picture's random calls: which tiles flip, when and about which axis
		const chance = Math.min(1, FLIPS / (cols * rows))
		flips = []
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				if (p.random(1) >= chance) continue
				flips.push({
					x: ox + i * ss,
					y: oy + j * ss,
					start: 0,
					horizontal: p.random(1) < 0.5,
				})
			}
		}
		// Start times spread evenly over the loop, in a random order, so a few tiles are always turning
		const slots = flips.map((_, k) => k)
		p.shuffle(slots, true)
		for (const [k, f] of flips.entries()) {
			f.start = ((slots[k] + p.random(1)) / flips.length) * (p.TWO_PI - WINDOW)
		}
	}

	const arc2 = (
		g: p5.Graphics,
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
		const amp = a2 - a1
		const ma = p.map(amp, 0, p.TWO_PI, 0, 1)
		const cc = p.max(4, p.floor(p.max(r1, r2) * p.PI * ma))
		const da = amp / cc
		const c1 = withAlpha(col, alp1)
		const c2 = withAlpha(col, alp2)
		for (let i = 0; i < cc; i++) {
			const ang = a1 + da * i
			g.beginShape()
			g.fill(c1)
			g.vertex(x + p.cos(ang) * r1, y + p.sin(ang) * r1)
			g.vertex(x + p.cos(ang + da) * r1, y + p.sin(ang + da) * r1)
			g.fill(c2)
			g.vertex(x + p.cos(ang + da) * r2, y + p.sin(ang + da) * r2)
			g.vertex(x + p.cos(ang) * r2, y + p.sin(ang) * r2)
			g.endShape(p.CLOSE)
		}
	}

	const srect = (
		g: p5.Graphics,
		x: number,
		y: number,
		w: number,
		h: number,
		bb: number,
		col: p5.Color,
		a1: number,
		a2: number,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		const c1 = withAlpha(col, a1)
		const c2 = withAlpha(col, a2)
		const sides: [number, number][][] = [
			[
				[x - mw, y - mh],
				[x + mw, y - mh],
				[x + mw + bb, y - mh - bb],
				[x - mw - bb, y - mh - bb],
			],
			[
				[x + mw, y - mh],
				[x + mw, y + mh],
				[x + mw + bb, y + mh + bb],
				[x + mw + bb, y - mh - bb],
			],
			[
				[x + mw, y + mh],
				[x - mw, y + mh],
				[x - mw - bb, y + mh + bb],
				[x + mw + bb, y + mh + bb],
			],
			[
				[x - mw, y + mh],
				[x - mw, y - mh],
				[x - mw - bb, y - mh - bb],
				[x - mw - bb, y + mh + bb],
			],
		]
		for (const side of sides) {
			g.beginShape()
			g.fill(c1)
			g.vertex(side[0][0], side[0][1])
			g.vertex(side[1][0], side[1][1])
			g.fill(c2)
			g.vertex(side[2][0], side[2][1])
			g.vertex(side[3][0], side[3][1])
			g.endShape(p.CLOSE)
		}
	}

	p.draw = (): void => {
		if (!picture) return
		const phase = loopPhase(p)
		const ctx = p.drawingContext as CanvasRenderingContext2D
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(picture, 0, 0)
		for (const f of flips) {
			const u = (phase - f.start) / WINDOW
			if (u <= 0 || u >= 1) continue
			// An eased whole turn: slow at both ends
			const angle =
				Math.PI * 2 * (u - Math.sin(Math.PI * 2 * u) / (Math.PI * 2))
			const s = Math.cos(angle)
			ctx.fillStyle = "#fff"
			ctx.fillRect(f.x, f.y, size, size)
			ctx.save()
			ctx.translate(f.x + size / 2, f.y + size / 2)
			if (f.horizontal) ctx.scale(s, 1)
			else ctx.scale(1, s)
			ctx.drawImage(
				picture,
				f.x,
				f.y,
				size,
				size,
				-size / 2,
				-size / 2,
				size,
				size,
			)
			ctx.restore()
		}
		ctx.restore()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "popop_motion",
	})
}

new p5(sketch)
