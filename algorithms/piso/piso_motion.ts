import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of piso: the same tiled floor of medallions. The spoke ring of each medallion
// turns by one spoke per loop, the large medallions one way and the small ones the other, like
// gears, while each coloured half disc swings half a turn and back. The background, its 10 000
// arcs and the tiles are drawn once and kept. At time 0 it is the still's picture; it loops.

// Paths shared by every medallion of one size, in its own frame
type Shapes = {
	top: Path2D
	bottom: Path2D
	mid: Path2D
	halo: Path2D
	disc60: Path2D
	disc50: Path2D
	shade: Path2D
	disc30: Path2D
	dark: Path2D
	darkFill: CanvasGradient
	dot: Path2D
	pieRadius: number
}

type Rosca = {
	x: number
	y: number
	shapes: Shapes
	inv: boolean
	halo: CanvasGradient
	shade: CanvasGradient
	ang: number
	pie: string
	dir: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ctx: CanvasRenderingContext2D
	let ready = false
	let backdrop: HTMLCanvasElement
	let roscas: Rosca[] = []
	let div = 8
	let c1css = ""
	let c2css = ""
	let c3css = ""

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		ctx = p.drawingContext as CanvasRenderingContext2D
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const withAlpha = (c: p5.Color, alpha: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), alpha)

	const rgba = (c: p5.Color, alpha: number): string =>
		`rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha / 255})`

	const same = (a: p5.Color, b: p5.Color): boolean =>
		p.red(a) === p.red(b) &&
		p.green(a) === p.green(b) &&
		p.blue(a) === p.blue(b)

	// Draws a new color until it differs from the others (gives up on small palettes)
	const pickDifferent = (others: p5.Color[]): p5.Color => {
		let c = rcol()
		for (
			let tries = 0;
			tries < 100 && others.some((o) => same(o, c));
			tries++
		) {
			c = rcol()
		}
		return c
	}

	// Ring between two radii, filled with a radial gradient from alpha shd1 at r1 to shd2 at r2
	const ringGradient = (
		r1: number,
		r2: number,
		col: p5.Color,
		shd1: number,
		shd2: number,
	): CanvasGradient => {
		const gradient = ctx.createRadialGradient(0, 0, r1, 0, 0, r2)
		gradient.addColorStop(0, rgba(col, shd1))
		gradient.addColorStop(1, rgba(col, shd2))
		return gradient
	}

	const ringPath = (r1: number, r2: number): Path2D => {
		const path = new Path2D()
		path.arc(0, 0, Math.max(r1, r2), 0, p.TAU)
		path.arc(0, 0, Math.min(r1, r2), p.TAU, 0, true)
		path.closePath()
		return path
	}

	const discPath = (r: number): Path2D => {
		const path = new Path2D()
		path.arc(0, 0, r, 0, p.TAU)
		return path
	}

	const makeShapes = (ss: number): Shapes => {
		const da = p.TWO_PI / div
		const ww = ss * 0.2
		const hh = (ss * 0.8) / div
		const top = new Path2D()
		const bottom = new Path2D()
		const mid = new Path2D()
		const rect = (path: Path2D, a: number, y: number): void => {
			// A rect centred on (ss * 0.35, y), turned by a about the origin
			const c = Math.cos(a)
			const s = Math.sin(a)
			const corners = [
				[ss * 0.35 - ww / 2, y - hh / 2],
				[ss * 0.35 + ww / 2, y - hh / 2],
				[ss * 0.35 + ww / 2, y + hh / 2],
				[ss * 0.35 - ww / 2, y + hh / 2],
			]
			corners.forEach(([x, yy], n) => {
				const px = x * c - yy * s
				const py = x * s + yy * c
				if (n === 0) path.moveTo(px, py)
				else path.lineTo(px, py)
			})
			path.closePath()
		}
		for (let k = 0; k < div; k++) {
			const a = da * (k + 1)
			rect(top, a, -hh * 0.4)
			rect(bottom, a, hh * 0.4)
			rect(mid, a, 0)
		}
		return {
			top,
			bottom,
			mid,
			halo: ringPath(ss * 0.25, ss),
			disc60: discPath(ss * 0.3),
			disc50: discPath(ss * 0.25),
			shade: ringPath(ss * 0.25, ss * 0.05),
			disc30: discPath(ss * 0.15),
			dark: ringPath(ss * 0.15, ss * 0.1),
			darkFill: ringGradient(ss * 0.15, ss * 0.1, p.color(0), 20, 0),
			dot: discPath(ss * 0.025),
			pieRadius: ss * 0.25,
		}
	}

	const build = (): void => {
		ready = false
		p.randomSeed(seed)
		p.noiseSeed(seed)
		ctx.setTransform(1, 0, 0, 1, 0, 0)

		// Drawn in a 960 x 960 space
		const unit = p.min(p.width, p.height) / 960

		const c1 = rcol()
		const c2 = pickDifferent([c1])
		const c3 = pickDifferent([c1, c2])
		c1css = rgba(c1, 255)
		c2css = rgba(c2, 255)
		c3css = rgba(c3, 255)
		p.background(p.lerpColor(c1, p.color(0), 0.2))
		p.rectMode(p.CENTER)
		p.strokeWeight(unit)

		const amp1 = p.random(0.7, 0.95)
		const amp2 = p.random(0.3, 0.5 - amp1 * 0.5) * 2

		for (let i = 0; i < 10000; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.width * p.random(0.015)
			const a1 = p.random(p.TWO_PI)
			const a2 = a1 + p.random(p.HALF_PI)
			p.stroke(withAlpha(rcol(), 40))
			p.noFill()
			p.arc(x, y, s, s, a1, a2, p.OPEN)
		}

		const cc = p.floor(p.random(3, 8))
		const ss = p.width / cc
		// Square cells: enough rows to cover the height
		const rows = p.max(cc, p.ceil(p.height / ss))

		div = p.floor(p.random(8, 17))

		const det = p.random(0.01) / unit
		const des = p.random(100000)

		for (let j = -1; j < rows; j++) {
			for (let i = -1; i < cc; i++) {
				const xx = (i + 0.5) * ss
				const yy = (j + 0.5) * ss
				// Java's % keeps the sign, so -1 is neither even nor odd here
				const even = (i + j) % 2 === 0
				const odd = (i + j) % 2 === 1
				p.fill(even ? c1 : c3)
				p.noStroke()
				p.rect(xx + ss * 0.5, yy + ss * 0.5, ss, ss)
				arc2(
					xx + ss * 0.5,
					yy + ss * 0.5,
					ss * 0.1,
					ss * 0.6,
					odd ? c1 : c3,
					0,
					255,
				)
				p.fill(even ? c3 : c1)
				p.arc(
					xx,
					yy + ss * 0.5,
					ss * 0.2,
					ss * 0.2,
					p.PI * 1.5,
					p.PI * 2.5,
					p.PIE,
				)
				p.arc(
					xx + ss,
					yy + ss * 0.5,
					ss * 0.2,
					ss * 0.2,
					p.PI * 0.5,
					p.PI * 1.5,
					p.PIE,
				)
				p.arc(xx + ss * 0.5, yy, ss * 0.2, ss * 0.2, 0, p.PI, p.PIE)
				p.arc(xx + ss * 0.5, yy + ss, ss * 0.2, ss * 0.2, p.PI, p.TWO_PI, p.PIE)
				p.stroke(withAlpha(rcol(), 40))
				p.fill(withAlpha(rcol(), 16))
				p.rect(xx, yy, ss, ss)
				p.fill(withAlpha(rcol(), 12))
				p.rect(xx - ss * 0.5, yy - ss * 0.5, ss, ss)
				p.noStroke()
				p.fill(withAlpha(rcol(), 8))
				p.ellipse(xx, yy, ss, ss)
			}
		}

		// Everything so far stays still: keep it
		backdrop = document.createElement("canvas")
		backdrop.width = p.width
		backdrop.height = p.height
		backdrop.getContext("2d")?.drawImage(ctx.canvas, 0, 0, p.width, p.height)

		const big = makeShapes(ss * amp1)
		const small = makeShapes(ss * amp2)
		p.noiseDetail(1, 0.5)
		roscas = []
		for (let j = -1; j < rows; j++) {
			for (let i = -1; i < cc; i++) {
				const xx = (i + 0.5) * ss
				const yy = (j + 0.5) * ss
				roscas.push(rosca(xx, yy, big, 1, des, det))
				roscas.push(rosca(xx + ss * 0.5, yy + ss * 0.5, small, -1, des, det))
			}
		}
		ready = true
	}

	// One medallion's colours and angle, with the still's random calls
	const rosca = (
		xx: number,
		yy: number,
		shapes: Shapes,
		dir: number,
		des: number,
		det: number,
	): Rosca => {
		const ss = shapes.pieRadius * 4
		const inv = p.random(1) < 0.5
		const halo = ringGradient(ss * 0.25, ss, rcol(), 20, 0)
		const shade = ringGradient(ss * 0.25, ss * 0.05, rcol(), 150, 0)
		const ang = p.noise(des + xx * det, des + yy * det) * p.TAU
		const pie = rgba(rcol(), 255)
		return { x: xx, y: yy, shapes, inv, halo, shade, ang, pie, dir }
	}

	// Full ring whose alpha goes from shd1 at diameter s1 to shd2 at diameter s2
	const arc2 = (
		x: number,
		y: number,
		s1: number,
		s2: number,
		col: p5.Color,
		shd1: number,
		shd2: number,
	): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		if (r1 === r2) return
		const gradient = ctx.createRadialGradient(x, y, r1, x, y, r2)
		gradient.addColorStop(0, rgba(col, shd1))
		gradient.addColorStop(1, rgba(col, shd2))
		ctx.fillStyle = gradient
		ctx.beginPath()
		ctx.arc(x, y, p.max(r1, r2), 0, p.TAU)
		ctx.arc(x, y, p.min(r1, r2), p.TAU, 0, true)
		ctx.closePath()
		ctx.fill()
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		const spin = phase / div
		const swing = (Math.PI * (1 - Math.cos(phase))) / 2
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(backdrop, 0, 0)
		for (const r of roscas) {
			const s = r.shapes
			ctx.setTransform(1, 0, 0, 1, r.x, r.y)
			ctx.fillStyle = r.halo
			ctx.fill(s.halo)
			const a = spin * r.dir
			ctx.setTransform(
				Math.cos(a),
				Math.sin(a),
				-Math.sin(a),
				Math.cos(a),
				r.x,
				r.y,
			)
			ctx.fillStyle = r.inv ? "#000" : "#fff"
			ctx.fill(s.top)
			ctx.fillStyle = r.inv ? "#fff" : "#000"
			ctx.fill(s.bottom)
			ctx.fillStyle = c2css
			ctx.fill(s.mid)
			ctx.setTransform(1, 0, 0, 1, r.x, r.y)
			ctx.fill(s.disc60)
			ctx.fillStyle = c3css
			ctx.fill(s.disc50)
			ctx.fillStyle = r.shade
			ctx.fill(s.shade)
			const pa = r.ang - swing * r.dir
			ctx.fillStyle = r.pie
			ctx.beginPath()
			ctx.moveTo(0, 0)
			ctx.arc(0, 0, s.pieRadius, pa, pa + Math.PI)
			ctx.closePath()
			ctx.fill()
			ctx.fillStyle = c1css
			ctx.fill(s.disc30)
			ctx.fillStyle = s.darkFill
			ctx.fill(s.dark)
			ctx.fillStyle = "rgba(255, 255, 255, 0.157)"
			ctx.fill(s.dot)
		}
		ctx.setTransform(1, 0, 0, 1, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "piso_motion",
	})
}

new p5(sketch)
