import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Segment = {
	x1: number
	y1: number
	x2: number
	y2: number
	color: p5.Color
}

type Vine = {
	segments: Segment[]
	// Whole laps of the light per loop
	laps: number
	phase: number
}

type Dot = {
	x: number
	y: number
	s: number
	color: p5.Color
	phase: number
}

// Moving version of enredaderas: the same vines, which dim while a light runs along each path,
// and dots that breathe. At time 0 the picture is the still's; it loops over 8 seconds.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let unit = 1
	let cell = 1
	let columns = 40
	let vines: Vine[] = []
	let dots: Dot[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		colors = await getColorPalette()
		build()
	}

	const build = (): void => {
		p.randomSeed(seed)
		unit = p.width / 960
		columns = 40
		cell = p.width / columns
		dots = []
		vines = []

		for (let i = 0; i < 8; i++) {
			let xx = p.random(p.width + cell)
			let yy = p.random(p.width + cell)
			xx -= xx % cell
			yy -= yy % cell
			const s = p.int(p.random(1, 3)) * cell
			dots.push({ x: xx, y: yy, s, color: rcol(), phase: 0 })
		}

		for (let j = 0; j < 40; j++) {
			const points: { x: number; y: number }[] = []
			let dir = 3
			let xx = p.int(p.random(1, columns))
			let yy = columns
			const vel = p.int(p.random(1, p.random(1, 8)))

			for (let i = 0; i < 100; i++) {
				xx += p.int(p.cos(dir * p.HALF_PI) * vel)
				yy += p.int(p.sin(dir * p.HALF_PI) * vel)
				points.push({ x: xx, y: yy })
				const branch = p.random(1)
				if (branch < 0.5) {
					const turn = p.random(1)
					if (turn < 0.5) {
						dir++
						dir %= 4
					} else {
						dir--
						if (dir < 0) dir += 4
					}
				} else if (dir === 1) {
					const turn = p.random(1)
					dir += turn < 0.5 ? -1 : 1
				} else {
					const turn = p.random(1)
					if (turn < 0.5) dir = 3
				}
			}

			rcol()
			// The first point's color is drawn and unused, as in the still
			rcol()
			const segments: Segment[] = []
			for (let i = 1; i < points.length; i++) {
				const previous = points[i - 1]
				const point = points[i]
				segments.push({
					x1: previous.x * cell,
					y1: previous.y * cell,
					x2: point.x * cell,
					y2: point.y * cell,
					color: rcol(),
				})
			}
			vines.push({ segments, laps: 1, phase: 0 })
		}

		// Motion-only values, drawn after all of the still's
		for (const dot of dots) dot.phase = p.random(p.TWO_PI)
		for (const vine of vines) {
			vine.laps = p.int(p.random(1, 3))
			vine.phase = p.random(vine.segments.length)
		}

		ready = true
	}

	const rcol = (): p5.Color => {
		return p.color(colors[p.floor(p.random(colors.length))])
	}

	p.draw = (): void => {
		if (!ready) return

		const loop = loopPhase(p)
		// 0 at the start and end of the loop: the vines dim and the lights show in between
		const fade = (1 - Math.cos(loop)) / 2
		p.background(190)
		p.rectMode(p.CENTER)
		p.noStroke()
		p.fill(200)
		for (let j = 0; j < columns; j++) {
			for (let i = 0; i < columns; i++) {
				p.rect(i * cell, j * cell, 4 * unit, 4 * unit)
			}
		}

		for (const dot of dots) {
			// A swing that is zero at time 0
			const pulse =
				1 + 0.09 * (Math.sin(2 * loop + dot.phase) - Math.sin(dot.phase))
			p.fill(dot.color)
			p.ellipse(dot.x, dot.y, dot.s * pulse, dot.s * pulse)
		}

		p.noFill()
		p.strokeWeight(3 * unit)
		for (const vine of vines) {
			const count = vine.segments.length
			const head = (vine.phase + (loop / p.TWO_PI) * vine.laps * count) % count
			for (let i = 0; i < count; i++) {
				const segment = vine.segments[i]
				const behind = (head - i + count) % count
				const trail = 22
				const lit = behind < trail ? p.map(behind, 0, trail, 255, 28) : 28
				const alpha = p.lerp(255, lit, fade)
				p.stroke(
					p.red(segment.color),
					p.green(segment.color),
					p.blue(segment.color),
					alpha,
				)
				p.line(segment.x1, segment.y1, segment.x2, segment.y2)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "enredaderas/enredaderas_motion",
	})
}

new p5(sketch)
