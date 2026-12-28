import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// How far amp1 swings either way, and how much the wave's phase shifts from one cell to the next
const SWING = 0.12
const WAVE = 0.55

// Moving version of opop: the same grid of gradient squares and crosses, with the inner square
// and the corner squares breathing in turn as a wave travels across the grid diagonally. At time
// 0 it is the still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let cc = 2
	let c1: p5.Color
	let c2: p5.Color
	let c3: p5.Color
	let c4: p5.Color
	let baseAmp = 0.5
	// What does not move, drawn once with the still's code. Under: the background and each cell's
	// big square with its faint outline. Over: the frames around the corners and the faint rings,
	// which only overlap pieces of their own cell or of cells drawn before, so they stay on top.
	let under: p5.Framebuffer | null = null
	let over: p5.Framebuffer | null = null
	// The moving pieces, drawn each frame on a 2D canvas: gradients and dots there cost far less
	// than as WEBGL shapes
	let moving: p5.Graphics | null = null
	let backgroundColor: p5.Color

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for per-vertex fill gradients, with the origin moved back to the top-left
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		backgroundColor = rcol()
		cc = p.floor(p.random(2, 10) * p.random(0.5, 1)) * 2
		c1 = rcol()
		c2 = rcol()
		c3 = rcol()
		c4 = rcol()
		baseAmp = p.random(0.2, 0.8)
		// cc1 to cc4 start as random colors, then get overwritten
		for (let k = 0; k < 4; k++) rcol()

		if (!under) under = p.createFramebuffer({ density: 1 })
		if (!over) over = p.createFramebuffer({ density: 1 })
		if (!moving) {
			moving = p.createGraphics(p.width, p.height)
			moving.pixelDensity(1)
		}
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)

		under.begin()
		p.background(backgroundColor)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()
		forCells(rows, (i, j, colors) => {
			quad(ss * (i + 0.5), ss * (j + 0.5), ss, ss, colors[0], colors[1])
			p.stroke(p.red(colors[1]), p.green(colors[1]), p.blue(colors[1]), 20)
		})
		p.pop()
		under.end()

		over.begin()
		p.clear()
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.rectMode(p.CENTER)
		forCells(rows, (i, j, colors) => {
			p.noFill()
			p.stroke(colors[0])
			p.rect(ss * i, ss * j, ss * 0.6, ss * 0.6)
			p.stroke(p.red(colors[1]), p.green(colors[1]), p.blue(colors[1]), 20)
			arc2(ss * i, ss * j, 0, ss, 0, p.TAU, c1, 20, 0)
		})
		p.pop()
		over.end()
		ready = true
	}

	// The cells in drawing order, with their colours [cc1, cc2, cc3, cc4]
	const forCells = (
		rows: number,
		fn: (i: number, j: number, colors: p5.Color[]) => void,
	): void => {
		const even = [c1, p.lerpColor(c1, c2, 0.05), c3, p.lerpColor(c3, c4, 0.05)]
		const odd = [c2, p.lerpColor(c2, c1, 0.05), c4, p.lerpColor(c4, c3, 0.05)]
		for (let j = -1; j <= rows; j++) {
			for (let i = -1; i <= cc; i++) fn(i, j, (i + j) % 2 === 0 ? even : odd)
		}
	}

	p.draw = (): void => {
		if (!ready || !under || !over || !moving) return
		const loop = loopPhase(p)
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)
		const g = moving.drawingContext as CanvasRenderingContext2D
		const css = (c: p5.Color, alpha = 1): string =>
			`rgba(${p.red(c)}, ${p.green(c)}, ${p.blue(c)}, ${alpha})`
		const dot = css(c1)

		g.clearRect(0, 0, p.width, p.height)
		g.lineWidth = 1
		// The faint outline each square takes from the stroke the cell before left set
		let outline: string | null = null
		forCells(rows, (i, j, colors) => {
			const [cc1, cc2, cc3, cc4] = colors.map((c) => css(c))
			const amp1 = amplitude(i, j, loop)
			const amp2 = 1 - amp1
			const x = ss * i
			const y = ss * j
			gradientSquare(
				g,
				x + ss * 0.5,
				y + ss * 0.5,
				ss * amp1,
				cc2,
				cc1,
				outline,
			)
			gradientSquare(g, x, y, ss * amp2, cc4, cc3, outline)
			gradientSquare(g, x, y, ss * amp2 * 0.5, cc3, cc4, outline)
			g.fillStyle = dot
			g.beginPath()
			g.arc(x, y, ss * amp2 * 0.125, 0, Math.PI * 2)
			g.fill()
			outline = css(colors[1], 20 / 255)
		})

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.image(under, 0, 0)
		p.image(moving, 0, 0)
		p.image(over, 0, 0)
		p.pop()
	}

	// amp1 of a cell: the wave's offset is zero at time 0
	const amplitude = (i: number, j: number, loop: number): number => {
		const phi = (i + j) * WAVE
		return p.constrain(
			baseAmp + SWING * (Math.sin(loop + phi) - Math.sin(phi)),
			0.05,
			0.95,
		)
	}

	// A square centred on (x, y), with a vertical gradient and an optional outline
	const gradientSquare = (
		g: CanvasRenderingContext2D,
		x: number,
		y: number,
		s: number,
		top: string,
		bottom: string,
		outline: string | null,
	): void => {
		const h = s * 0.5
		const gradient = g.createLinearGradient(0, y - h, 0, y + h)
		gradient.addColorStop(0, top)
		gradient.addColorStop(1, bottom)
		g.fillStyle = gradient
		g.fillRect(x - h, y - h, s, s)
		if (outline) {
			g.strokeStyle = outline
			g.strokeRect(x - h, y - h, s, s)
		}
	}

	const quad = (
		x: number,
		y: number,
		w: number,
		h: number,
		c1: p5.Color,
		c2: p5.Color,
	): void => {
		const mw = w * 0.5
		const mh = h * 0.5
		p.beginShape()
		p.fill(c1)
		p.vertex(x - mw, y - mh)
		p.vertex(x + mw, y - mh)
		p.fill(c2)
		p.vertex(x + mw, y + mh)
		p.vertex(x - mw, y + mh)
		p.endShape(p.CLOSE)
	}

	// Ring of quads fading from alp1 inside to alp2 outside, one shape per call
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
		const amp = a2 - a1
		const ma = p.map(amp, 0, p.TWO_PI, 0, 1)
		const cc = p.max(1, p.floor(p.max(r1, r2) * p.PI * ma))
		const da = amp / cc
		const r = p.red(col)
		const g = p.green(col)
		const b = p.blue(col)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < cc; i++) {
			const ang = a1 + da * i
			const inner1: [number, number] = [
				x + p.cos(ang) * r1,
				y + p.sin(ang) * r1,
			]
			const inner2: [number, number] = [
				x + p.cos(ang + da) * r1,
				y + p.sin(ang + da) * r1,
			]
			const outer2: [number, number] = [
				x + p.cos(ang + da) * r2,
				y + p.sin(ang + da) * r2,
			]
			const outer1: [number, number] = [
				x + p.cos(ang) * r2,
				y + p.sin(ang) * r2,
			]
			p.fill(r, g, b, alp1)
			p.vertex(...inner1)
			p.vertex(...inner2)
			p.fill(r, g, b, alp2)
			p.vertex(...outer2)
			p.fill(r, g, b, alp1)
			p.vertex(...inner1)
			p.fill(r, g, b, alp2)
			p.vertex(...outer2)
			p.vertex(...outer1)
		}
		p.endShape()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "opop/opop_motion",
	})
}

new p5(sketch)
