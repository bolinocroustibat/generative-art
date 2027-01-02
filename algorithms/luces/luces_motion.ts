import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of luces: the same fanned gradient under stripes, hexagons, thick X marks,
// triangles with soft shadows and glowing dots. Each triangle swings back and forth about its
// centre, its shadow with it, and the X marks pulse in size, each with a phase of its own. The background, the first hexagons and the dots are drawn once and copied. At time 0 it
// is the still's picture; it loops.

// Drawn in a 600 x 800 space, scaled to fit the canvas
const BASE_W = 600
const BASE_H = 800
// How much the X marks grow and shrink
const PULSE = 0.3

// One stroke pass of an X mark
type Stroke = { color: string; weight: number }
type Cross = {
	x: number
	y: number
	t: number
	strokes: Stroke[]
	offset: number
}
type Hexagon = {
	x: number
	y: number
	tam: number
	stroke: string
	fill: string
}
type Triangle = {
	x: number
	y: number
	tam: number
	ang: number
	fill: string
	// Swing, in radians, and phase
	swing: number
	offset: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let crosses: Cross[] = []
	let hexagons: Hexagon[] = []
	let triangles: Triangle[] = []
	let under: HTMLCanvasElement | null = null
	let over: HTMLCanvasElement | null = null
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(9999999))
		build()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const withAlpha = (c: p5.Color, alpha: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), alpha)

	const css = (c: p5.Color): string =>
		`rgba(${p.red(c)},${p.green(c)},${p.blue(c)},${p.alpha(c) / 255})`

	// A copy of the canvas as it is now
	const snapshot = (): HTMLCanvasElement => {
		const source = (p.drawingContext as CanvasRenderingContext2D).canvas
		const copy = document.createElement("canvas")
		copy.width = source.width
		copy.height = source.height
		copy.getContext("2d")?.drawImage(source, 0, 0)
		return copy
	}

	const poly = (
		x: number,
		y: number,
		d: number,
		cant: number,
		ang: number,
	): void => {
		const r = d / 2
		const da = p.TWO_PI / cant
		p.beginShape()
		for (let i = 0; i < cant; i++) {
			p.vertex(x + p.cos(ang + da * i) * r, y + p.sin(ang + da * i) * r)
		}
		p.endShape(p.CLOSE)
	}

	// The same polygon as a canvas path
	const polyPath = (
		ctx: CanvasRenderingContext2D,
		x: number,
		y: number,
		d: number,
		cant: number,
		ang: number,
	): void => {
		const r = d / 2
		const da = p.TWO_PI / cant
		ctx.beginPath()
		for (let i = 0; i < cant; i++) {
			ctx.lineTo(x + Math.cos(ang + da * i) * r, y + Math.sin(ang + da * i) * r)
		}
		ctx.closePath()
	}

	// Lines fanning from the left edge to the top-right corner, and from the right edge to
	// the bottom-left corner, shading from one color to the other
	const degrade = (c1: p5.Color, c2: p5.Color, w: number, h: number): void => {
		p.strokeWeight(2)
		for (let i = 0; i < h; i++) {
			p.stroke(p.lerpColor(c1, c2, i / h))
			p.line(0, i, w, 0)
			p.line(w, h - i, 0, h)
		}
	}

	// Three hexagons, drawn now when `draw` is true, else stored
	const addHexagons = (
		w: number,
		h: number,
		maxSize: number,
		draw: boolean,
	): void => {
		for (let i = 0; i < 3; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const tam = p.random(30, maxSize)
			const col = rcol()
			if (draw) {
				p.strokeWeight(1)
				p.stroke(col)
				p.fill(withAlpha(col, 240))
				poly(x, y, tam, 6, 0)
			} else {
				hexagons.push({
					x,
					y,
					tam,
					stroke: css(col),
					fill: css(withAlpha(col, 240)),
				})
			}
		}
	}

	// The still's random calls, in the same order. What lies under the X marks and what lies
	// over the triangles are drawn on the canvas and copied; the rest is stored.
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		crosses = []
		hexagons = []
		triangles = []
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const w = p.width / unit
		const h = p.height / unit
		p.clear()
		p.push()
		p.scale(unit)
		p.strokeCap(p.ROUND)
		degrade(rcol(), rcol(), w, h)

		let des = p.floor(p.random(4, 9))
		if (p.random(2) < 1) {
			p.stroke(withAlpha(rcol(), 200))
			for (let i = -p.floor(p.random(des)); i < w; i += des) {
				p.line(i, 0, i, h)
			}
		} else {
			p.stroke(withAlpha(rcol(), 200))
			p.strokeWeight(2)
			des = p.floor(p.random(5, 14))
			for (let i = -p.floor(p.random(des)); i < w + h; i += des) {
				p.line(i, -2, -2, i)
			}
		}
		addHexagons(w, h, 900, true)
		p.pop()
		under = snapshot()

		for (let i = 0; i < 120; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const t = p.random(3, 30)
			const gro = t * p.random(0.2, 0.4)
			const strokes: Stroke[] = []
			for (let j = 0; j < gro - 2; j += 4) {
				strokes.push({ color: css(rcol()), weight: gro - j })
			}
			crosses.push({ x, y, t, strokes, offset: 0 })
		}
		addHexagons(w, h, 700, false)

		const ttt = p.random(2.3, 9)
		for (let i = 0; i < 60; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const tam = p.random(30, 90) * ttt
			const ang = p.floor(p.random(6)) * (p.TWO_PI / 12)
			// A stroke color that is never used, kept for the random sequence
			rcol()
			triangles.push({ x, y, tam, ang, fill: css(rcol()), swing: 0, offset: 0 })
		}

		p.clear()
		p.push()
		p.scale(unit)
		p.noStroke()
		for (let i = 0; i < 40; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const tam = p.random(5, 20)
			const umb = p.random(1.15, 1.3)
			p.fill(255, 30)
			p.ellipse(x, y, tam * umb, tam * umb)
			p.fill(rcol())
			p.ellipse(x, y, tam, tam)
		}
		for (let i = 0; i < 20; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const tam = p.random(20, 60)
			const umb = p.random(1.15, 1.3)
			p.fill(255, 30)
			p.ellipse(x, y, tam * umb, tam * umb)
			p.fill(255)
			p.ellipse(x, y, tam, tam)
		}
		p.pop()
		over = snapshot()

		// Motion only, after all of the still's random calls
		for (const cross of crosses) cross.offset = p.random(p.TWO_PI)
		for (const triangle of triangles) {
			const dir = p.random(1) < 0.5 ? -1 : 1
			triangle.swing = dir * p.random(0.25, 0.45)
			triangle.offset = p.random(p.TWO_PI)
		}
	}

	p.draw = (): void => {
		if (!under || !over) return
		const ctx = p.drawingContext as CanvasRenderingContext2D
		const phase = loopPhase(p)
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.clearRect(0, 0, p.width, p.height)
		ctx.drawImage(under, 0, 0)
		ctx.setTransform(unit, 0, 0, unit, 0, 0)

		// X marks, each stroke pass a pair of lines, scaled by the pulse
		ctx.lineCap = "square"
		ctx.lineJoin = "miter"
		for (const c of crosses) {
			const k =
				1 + PULSE * 0.5 * (Math.cos(c.offset) - Math.cos(phase + c.offset))
			const d = (c.t / 2) * k
			for (const s of c.strokes) {
				ctx.strokeStyle = s.color
				ctx.lineWidth = s.weight * k
				ctx.beginPath()
				ctx.moveTo(c.x - d, c.y - d)
				ctx.lineTo(c.x + d, c.y + d)
				ctx.moveTo(c.x + d, c.y - d)
				ctx.lineTo(c.x - d, c.y + d)
				ctx.stroke()
			}
		}

		ctx.lineWidth = 1
		for (const hex of hexagons) {
			polyPath(ctx, hex.x, hex.y, hex.tam, 6, 0)
			ctx.fillStyle = hex.fill
			ctx.fill()
			ctx.strokeStyle = hex.stroke
			ctx.stroke()
		}

		// Triangles, swinging, each under its shadow of five soft strokes
		ctx.strokeStyle = "rgba(0,0,0,0.0235)"
		for (const tri of triangles) {
			const ang =
				tri.ang +
				tri.swing * (Math.sin(phase + tri.offset) - Math.sin(tri.offset))
			polyPath(ctx, tri.x, tri.y, tri.tam, 3, ang)
			for (let j = 5; j > 0; j--) {
				ctx.lineWidth = j
				ctx.stroke()
			}
			ctx.fillStyle = tri.fill
			ctx.fill()
		}

		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.drawImage(over, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
			build()
		},
		algorithmName: "luces_motion",
	})
}

new p5(sketch)
