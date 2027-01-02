import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of linesrects: the same ribbons, tiles and segmented rings. Each ring turns
// around its center with its shadows, under and over the same layers as in the still: small
// rings make one whole turn per loop, large ones swing back and forth, each one its own way. At
// time 0 it is the still's picture; it loops.

type Point = { x: number; y: number }

// A ring, drawn unturned on its own canvas whose top left corner sits at (ox, oy)
type Ring = {
	canvas: HTMLCanvasElement
	x: number
	y: number
	ox: number
	oy: number
	s2: number
	// Whole turns per loop (±1), or 0 for a swing of `amp` radians from phase `phi`
	turns: number
	amp: number
	phi: number
}

// Rings narrower than this (in the 960 space) make whole turns, wider ones swing
const TURNING_SIZE = 400

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	// The layer being drawn into
	let ctx: CanvasRenderingContext2D
	let ready = false
	// Drawn bottom to top: flats[0], rings[0], flats[1], rings[1], ..., flats[8]
	let flats: HTMLCanvasElement[] = []
	let rings: Ring[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const newCanvas = (
		w: number,
		h: number,
	): [HTMLCanvasElement, CanvasRenderingContext2D] => {
		const canvas = document.createElement("canvas")
		canvas.width = w
		canvas.height = h
		const context = canvas.getContext("2d")
		if (!context) throw new Error("no 2D context")
		return [canvas, context]
	}

	// Starts a new full-size flat layer and draws into it
	const newFlat = (): void => {
		const [canvas, context] = newCanvas(p.width, p.height)
		flats.push(canvas)
		ctx = context
	}

	const build = (): void => {
		ready = false
		flats = []
		rings = []
		newFlat()
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.fillStyle = "#D5DEE3"
		ctx.fillRect(0, 0, p.width, p.height)

		// Drawn in a 960 x 960 space
		const unit = p.min(p.width, p.height) / 960
		const anc = 8

		// Faint 5 px grid: neighbor rects stroke each shared edge twice
		const cell = 5 * unit
		ctx.lineWidth = unit
		ctx.strokeStyle = "rgba(0,0,0,0.016)"
		ctx.beginPath()
		for (let y = 0; y <= p.height; y += cell) {
			ctx.moveTo(0, y)
			ctx.lineTo(p.width, y)
		}
		for (let x = 0; x <= p.width; x += cell) {
			ctx.moveTo(x, 0)
			ctx.lineTo(x, p.height)
		}
		ctx.stroke()

		for (let c = 0; c < 8; c++) {
			const ss = 5 * 2 ** p.floor(p.random(3)) * unit
			const cw = p.floor(p.width / ss) + 1
			const ch = p.floor(p.height / ss) + 1

			const ia = p.random(p.TWO_PI)
			let an = 0

			let x = p.random(p.width)
			let y = p.random(p.height)
			const s2 = 960 * unit * p.random(0.1, 1) * p.random(1)
			const s1 = s2 * p.random(p.random(0.5, 0.8), p.random(0.8, 1))
			// The ring and its shadows reach 0.6 * s2 from the center
			const reach = Math.ceil(0.6 * s2) + 2
			const ox = Math.floor(x) - reach
			const oy = Math.floor(y) - reach
			const [ringCanvas, ringCtx] = newCanvas(reach * 2, reach * 2)
			ringCtx.translate(-ox, -oy)
			ctx = ringCtx
			rings.push({
				canvas: ringCanvas,
				x,
				y,
				ox,
				oy,
				s2,
				turns: 0,
				amp: 0,
				phi: 0,
			})
			while (an < p.TWO_PI) {
				const aa = an
				an += p.random(p.TWO_PI) * p.random(1) * p.random(0.5, 1)
				if (an > p.TWO_PI) an = p.TWO_PI

				let shw = s2 * 0.2
				arcShadow(x, y, s2, s2 + shw, ia + aa, ia + an, 10)
				arcShadow(x, y, s1, s1 - shw, ia + aa, ia + an, 10)
				shw = s2 * 0.08
				arcShadow(x, y, s2, s2 + shw, ia + aa, ia + an, 18)
				arcShadow(x, y, s1, s1 - shw, ia + aa, ia + an, 18)

				ctx.fillStyle = css(rcol())
				sector(x, y, s1 * 0.5, s2 * 0.5, ia + aa, ia + an)
				ctx.fill()
			}
			newFlat()

			{
				const ccx = p.floor(p.random(1, 8))
				const ccy = p.floor(p.random(1, 8))
				x = p.floor(p.random(cw))
				y = p.floor(p.random(ch))
				rectShw(
					x * ss,
					y * ss,
					ccx * ss,
					ccy * ss,
					p.min(ccx * ss, ccy * ss) * 0.2,
					12,
				)
				for (let j = 0; j < ccy; j++) {
					for (let i = 0; i < ccx; i++) {
						ctx.fillStyle = css(rcol())
						ctx.fillRect((x + i) * ss, (y + j) * ss, ss, ss)
					}
				}
			}

			const cc = p.floor(p.random(-5, 4))
			for (let i = 0; i < cc; i++) {
				const s = p.floor(p.random(1, 6))
				x = p.floor(p.random(cw))
				y = p.floor(p.random(ch))
				rectShw(x * ss, y * ss, s * ss, s * ss, s * ss * 0.2, 12)
				ctx.fillStyle = css(rcol())
				ctx.fillRect(x * ss, y * ss, s * ss, s * ss)
			}

			let xx = p.floor(cw / 2)
			let yy = p.floor(ch / 2)
			let dir = p.floor(p.random(4))
			if (dir === 0) xx = 0
			if (dir === 1) yy = 0
			if (dir === 2) xx = cw
			if (dir === 3) yy = ch

			const points: Point[] = [{ x: xx, y: yy }]
			let inside = true
			while (inside) {
				// Truncated toward zero
				const dx = Math.trunc(p.cos(dir * p.HALF_PI))
				const dy = Math.trunc(p.sin(dir * p.HALF_PI))
				dir += p.floor(p.random(2)) * 2 - 1
				const des = anc / 2 + p.floor(p.random(1, p.random(4, 18)))
				xx += dx * des
				yy += dy * des
				points.push({ x: xx, y: yy })
				if (xx < 0 || xx > cw || yy < 0 || yy > ch) inside = false
			}

			for (let i = 1; i < points.length; i++) {
				const p1 = points[i - 1]
				const p2 = points[i]
				const ang = p.atan2(p2.y - p1.y, p2.x - p1.x)

				let d1 = 0
				let d2 = 0
				if (i > 1) {
					const p0 = points[i - 2]
					const ang2 = p.atan2(p0.y - p1.y, p0.x - p1.x)
					if (distance(ang, ang2) >= 0) d1 = 1
				}
				if (i < points.length - 1) {
					const p3 = points[i + 1]
					const ang2 = p.atan2(p2.y - p3.y, p2.x - p3.x)
					if (distance(ang, ang2) >= 0) d2 = 1
				}

				const half = ss * anc * 0.25
				const dx = p.cos(ang + p.HALF_PI) * half
				const dy = p.sin(ang + p.HALF_PI) * half
				let ux1 = p.cos(ang + p.PI * d1) * half
				let uy1 = p.sin(ang + p.PI * d1) * half
				let ux2 = p.cos(ang + p.PI * d2) * half
				let uy2 = p.sin(ang + p.PI * d2) * half
				if (i === 1) {
					ux1 = 0
					uy1 = 0
				}
				if (i === points.length - 1) {
					ux2 = 0
					uy2 = 0
				}

				const col = rcol()
				gradientQuad(
					[
						{ x: p1.x * ss - dx + ux1, y: p1.y * ss - dy + uy1 },
						{ x: p2.x * ss - dx + ux2, y: p2.y * ss - dy + uy2 },
						{ x: p2.x * ss + dx - ux2, y: p2.y * ss + dy - uy2 },
						{ x: p1.x * ss + dx - ux1, y: p1.y * ss + dy - uy1 },
					],
					css(col),
					css(p.lerpColor(col, p.color(0), 0.1)),
				)

				if (d1 === 0) {
					const x1 = p1.x * ss + dx - ux1
					const y1 = p1.y * ss + dy - uy1
					const x2 = p1.x * ss + dx + ux1
					const y2 = p1.y * ss + dy + uy1
					cornerShadow(
						x1,
						y1,
						x2,
						y2,
						p.atan2(y2 - y1, x2 - x1) + p.HALF_PI,
						ss,
					)
				}
				if (d1 === 1) {
					const x1 = p1.x * ss - dx + ux1
					const y1 = p1.y * ss - dy + uy1
					const x2 = p1.x * ss - dx - ux1
					const y2 = p1.y * ss - dy - uy1
					cornerShadow(
						x1,
						y1,
						x2,
						y2,
						p.atan2(y2 - y1, x2 - x1) - p.HALF_PI,
						ss,
					)
				}
			}
		}

		// Motion only, after all of the still's random calls
		for (const r of rings) {
			if (r.s2 < TURNING_SIZE * unit) {
				r.turns = p.random(1) < 0.5 ? -1 : 1
			} else {
				r.amp = p.random(0.25, 0.6) * (p.random(1) < 0.5 ? -1 : 1)
				r.phi = p.random(p.TWO_PI)
			}
		}
		ready = true
	}

	p.draw = (): void => {
		if (!ready) return
		const main = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		main.setTransform(1, 0, 0, 1, 0, 0)
		flats.forEach((flat, i) => {
			main.drawImage(flat, 0, 0)
			const r = rings[i]
			if (!r) return
			const angle =
				r.turns !== 0
					? phase * r.turns
					: (Math.sin(phase + r.phi) - Math.sin(r.phi)) * r.amp
			const c = Math.cos(angle)
			const s = Math.sin(angle)
			main.setTransform(c, s, -s, c, r.x, r.y)
			main.drawImage(r.canvas, r.ox - r.x, r.oy - r.y)
			main.setTransform(1, 0, 0, 1, 0, 0)
		})
	}

	const cornerShadow = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		a: number,
		ss: number,
	): void => {
		gradientQuad(
			[
				{ x: x1, y: y1 },
				{ x: x2, y: y2 },
				{ x: x2 + p.cos(a) * ss, y: y2 + p.sin(a) * ss },
				{ x: x1 + p.cos(a) * ss, y: y1 + p.sin(a) * ss },
			],
			black(30),
			black(0),
		)
	}

	// Soft shadow around a rectangle: four trapezoids fading outward
	const rectShw = (
		x: number,
		y: number,
		w: number,
		h: number,
		s: number,
		shw: number,
	): void => {
		const from = black(shw)
		const to = black(0)
		gradientQuad(
			[
				{ x, y },
				{ x: x + w, y },
				{ x: x + w + s, y: y - s },
				{ x: x - s, y: y - s },
			],
			from,
			to,
		)
		gradientQuad(
			[
				{ x: x + w, y },
				{ x: x + w, y: y + h },
				{ x: x + w + s, y: y + h + s },
				{ x: x + w + s, y: y - s },
			],
			from,
			to,
		)
		gradientQuad(
			[
				{ x: x + w, y: y + h },
				{ x, y: y + h },
				{ x: x - s, y: y + h + s },
				{ x: x + w + s, y: y + h + s },
			],
			from,
			to,
		)
		gradientQuad(
			[
				{ x, y: y + h },
				{ x, y },
				{ x: x - s, y: y - s },
				{ x: x - s, y: y + h + s },
			],
			from,
			to,
		)
	}

	// Quad whose first edge (0-1) has color `from` and opposite edge (2-3) color `to`,
	// as per-vertex fills on a quad with parallel edges
	const gradientQuad = (pts: Point[], from: string, to: string): void => {
		const ex = pts[1].x - pts[0].x
		const ey = pts[1].y - pts[0].y
		const len = Math.hypot(ex, ey)
		ctx.beginPath()
		ctx.moveTo(pts[0].x, pts[0].y)
		for (let i = 1; i < 4; i++) ctx.lineTo(pts[i].x, pts[i].y)
		ctx.closePath()
		if (len < 1e-6) {
			ctx.fillStyle = from
		} else {
			const nx = -ey / len
			const ny = ex / len
			const depth = (pts[3].x - pts[0].x) * nx + (pts[3].y - pts[0].y) * ny
			const gradient = ctx.createLinearGradient(
				pts[0].x,
				pts[0].y,
				pts[0].x + nx * depth,
				pts[0].y + ny * depth,
			)
			gradient.addColorStop(0, from)
			gradient.addColorStop(1, to)
			ctx.fillStyle = gradient
		}
		ctx.fill()
	}

	// Ring sector shadow fading from diameter s1 to diameter s2
	const arcShadow = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		a1: number,
		a2: number,
		alpha: number,
	): void => {
		const r1 = p.max(0, s1 * 0.5)
		const r2 = p.max(0, s2 * 0.5)
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, black(alpha))
		gradient.addColorStop(1, black(0))
		ctx.fillStyle = gradient
		sector(x, y, r1, r2, a1, a2)
		ctx.fill()
	}

	const sector = (
		x: number,
		y: number,
		r1: number,
		r2: number,
		a1: number,
		a2: number,
	): void => {
		ctx.beginPath()
		ctx.arc(x, y, p.max(0, r2), a1, a2)
		ctx.arc(x, y, p.max(0, r1), a2, a1, true)
		ctx.closePath()
	}

	// The original's angle difference, degrees and radians mixed as written
	const distance = (a: number, b: number): number => {
		const phi = p.abs(b - a) % p.TWO_PI
		const dist = phi > 180 ? 360 - phi : phi
		const diff = a - b
		const sign =
			(diff >= 0 && diff <= p.PI) || (diff <= -p.PI && diff >= -p.TWO_PI)
				? 1
				: -1
		return dist * sign
	}

	const black = (alpha: number): string => `rgba(0,0,0,${alpha / 255})`

	const css = (col: p5.Color): string =>
		`rgb(${p.red(col) | 0},${p.green(col) | 0},${p.blue(col) | 0})`

	const rcol = (): p5.Color => getRandomColor(p, colors)

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "linesrects/linesrects_motion",
	})
}

new p5(sketch)
