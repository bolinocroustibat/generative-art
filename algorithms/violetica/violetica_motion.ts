import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 600 x 800 space, scaled to fit the canvas
const BASE_W = 600
const BASE_H = 800
// How far, in sketch units, a drip's head can rise or fall
const MAX_RISE = 28

type Drip = {
	sprite: p5.Graphics
	// Where the sprite sits on the canvas, in pixels
	left: number
	top: number
	rise: number
	phase: number
}

type Cross = {
	x: number
	y: number
	tt: number
	weight: number
	color: p5.Color
	turn: number
}

// Moving version of violetica: the same drips slowly rise and fall, each at its own pace, as if
// they were still running down the hatched wall, and the crosses on top turn a quarter turn per
// loop (their symmetry step). Each drip is painted once into its own sprite, longer than the
// canvas so its foot never shows. Every term is zero at time 0, so it starts on the still's
// picture, and it loops over 8 s.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let unit = 1
	let w = BASE_W
	let h = BASE_H
	let background: p5.Image | null = null
	let drips: Drip[] = []
	let crosses: Cross[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	// A drip as the still paints it: a soft halo and a thick round stroke fading to the bottom
	// edge, then carried on in its last color to MAX_RISE below the canvas
	const paintDrip = (
		col: p5.Color,
		col2: p5.Color,
		x: number,
		y: number,
		tt: number,
	): Drip => {
		const reach = (tt / 0.6) * 0.5 + 2
		const left = Math.floor((x - reach) * unit)
		const top = Math.floor((y - reach) * unit)
		const right = Math.ceil((x + reach) * unit)
		const bottom = Math.ceil((h + MAX_RISE + 2 + tt) * unit)
		const sprite = p.createGraphics(right - left, bottom - top)
		sprite.pixelDensity(1)
		sprite.clear()
		sprite.push()
		sprite.translate(-left, -top)
		sprite.scale(unit)
		sprite.noStroke()
		sprite.fill(p.red(col), p.green(col), p.blue(col), 40)
		sprite.ellipse(x, y, tt / 0.6, tt / 0.6)
		sprite.strokeWeight(tt)
		sprite.strokeCap(p.ROUND)
		const len = h - y
		for (let j = 0; j < len; j++) {
			sprite.stroke(p.lerpColor(col, col2, j / len))
			sprite.line(x, y + j, x, y + j + 2)
		}
		sprite.stroke(col2)
		sprite.line(x, h, x, h + MAX_RISE + 2)
		sprite.pop()
		return { sprite, left, top, rise: 0, phase: 0 }
	}

	// Spends the random calls in the still's order, paints the hatched background once and keeps it
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit
		for (const drip of drips) drip.sprite.remove()

		p.push()
		p.scale(unit)
		p.noStroke()
		p.background(colors[0])
		p.strokeWeight(1)
		p.strokeCap(p.ROUND)
		const des = p.floor(p.random(2, 8))
		for (let i = -des; i < w + h; i += des) {
			p.stroke(0, 50)
			p.line(i, -2, -2, i)
			p.stroke(240, 50)
			p.line(i + 1, -2, -2, i + 1)
		}
		p.pop()
		background = p.get()

		drips = []
		for (let i = 0; i < 20; i++) {
			const col = rcol()
			const x = p.random(w)
			const y = p.random(h)
			const tt = p.random(40, 70)
			const col2 = rcol()
			drips.push(paintDrip(col, col2, x, y, tt))
		}

		crosses = []
		for (let i = 0; i < 80; i++) {
			const x = p.random(w)
			const y = p.random(h)
			const tt = p.random(2, 20)
			const weight = tt * p.random(0.3, 0.6)
			crosses.push({ x, y, tt, weight, color: rcol(), turn: 1 })
		}

		// Motion-only values, drawn after all of the still's
		for (const drip of drips) {
			drip.rise = p.random(10, MAX_RISE * 0.5)
			drip.phase = p.random(p.TWO_PI)
		}
		for (const cross of crosses) {
			cross.turn = p.random(1) < 0.5 ? -1 : 1
		}
	}

	p.draw = (): void => {
		if (!background) return
		const loop = loopPhase(p)

		p.image(background, 0, 0, p.width, p.height)
		for (const drip of drips) {
			// Up to twice `rise` either way, so at most MAX_RISE
			const dy =
				(Math.sin(loop + drip.phase) - Math.sin(drip.phase)) * drip.rise * unit
			p.image(drip.sprite, drip.left, drip.top + dy)
		}

		p.push()
		p.scale(unit)
		p.strokeCap(p.SQUARE)
		for (const c of crosses) {
			const a = (loop / 4) * c.turn
			const ca = Math.cos(a) * c.tt
			const sa = Math.sin(a) * c.tt
			p.strokeWeight(c.weight)
			p.stroke(c.color)
			// The two arms, (±tt, ±tt) turned by a
			p.line(c.x - ca + sa, c.y - sa - ca, c.x + ca - sa, c.y + sa + ca)
			p.line(c.x + ca + sa, c.y + sa - ca, c.x - ca - sa, c.y - sa + ca)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "violetica/violetica_motion",
	})
}

new p5(sketch)
