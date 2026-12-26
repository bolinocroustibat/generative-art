import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type LineMark = {
	kind: "line"
	x: number
	y: number
	s: number
	a: number
	strokeColor: p5.Color
	fillColor: p5.Color
	spin: number
	phase: number
}

type ArcMark = {
	kind: "arc"
	x: number
	y: number
	s: number
	a: number
	c1: p5.Color
	c2: p5.Color
	spin: number
	phase: number
}

type GridMark = {
	kind: "grid"
	x: number
	y: number
	rot: number
	diamonds: boolean
	d: number
	des: number
	dx: number
	dy: number
	count: number
	fillColor: p5.Color
	spin: number
	phase: number
}

type Mark = LineMark | ArcMark | GridMark

// Moving version of forms: the same marks, swinging and drifting in place. At time 0 it is the
// still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let backgroundColor: p5.Color
	let unit = 1
	let diag = 1
	let marks: Mark[] = []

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
		backgroundColor = rcol()
		unit = p.width / 960
		diag = p.dist(0, 0, p.width, p.height)
		marks = []

		let lastFill = p.color(255)
		const cc = p.int(p.random(8, p.random(8, 30)))
		for (let c = 0; c < cc; c++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(60, 260) * unit
			const a = p.random(p.TWO_PI)
			const rnd = p.int(p.random(3))
			// Set after the still's random calls, below
			const spin = 0
			const phase = 0
			if (rnd === 0) {
				const strokeColor = rcol()
				const fillColor = rcol()
				lastFill = fillColor
				marks.push({
					kind: "line",
					x,
					y,
					s,
					a,
					strokeColor,
					fillColor,
					spin,
					phase,
				})
			} else if (rnd === 1) {
				const c1 = rcol()
				let c2 = rcol()
				while (c1.toString() === c2.toString()) c2 = rcol()
				lastFill = c2
				marks.push({ kind: "arc", x, y, s, a, c1, c2, spin, phase })
			} else {
				const ccc = p.int(p.random(2, 16))
				const ss = p.random(80, p.random(200, 500)) * unit
				const d = (ss / ccc) * p.random(0.1, 0.4)
				const des = ss / ccc
				const diamonds = p.random(1) < 0.5
				marks.push({
					kind: "grid",
					x,
					y,
					rot: p.HALF_PI * 0.5 * p.int(p.random(4)),
					diamonds,
					d,
					des,
					dx: -ss * 0.5,
					dy: -ss * 0.5,
					count: cc,
					fillColor: lastFill,
					spin,
					phase,
				})
			}
		}
		// The motion's own random calls come after all of the still's, so the picture is the same
		for (const mark of marks) {
			mark.spin = p.random(0.4, 1.2) * (p.random(1) < 0.5 ? -1 : 1)
			mark.phase = p.random(p.TWO_PI)
		}
		ready = true
	}

	const rcol = (): p5.Color => {
		return p.color(colors[p.floor(p.random(colors.length))])
	}

	// Zero at time 0, and back to zero at the end of each loop
	const drift = (loop: number, phase: number): { x: number; y: number } => {
		return {
			x: (Math.sin(loop + phase) - Math.sin(phase)) * unit * 18,
			y: (Math.cos(loop + phase) - Math.cos(phase)) * unit * 18,
		}
	}

	// The swing of a mark's angle, in radians, also zero at time 0
	const swing = (loop: number, mark: Mark): number =>
		(Math.sin(loop + mark.phase) - Math.sin(mark.phase)) * mark.spin

	p.draw = (): void => {
		if (!ready) return

		const loop = loopPhase(p)
		p.background(backgroundColor)
		p.rectMode(p.CORNER)

		for (const mark of marks) {
			const offset = drift(loop, mark.phase)
			if (mark.kind === "line") {
				const a = mark.a + swing(loop, mark)
				p.stroke(mark.strokeColor)
				p.strokeWeight(mark.s)
				p.strokeCap(p.SQUARE)
				p.line(
					mark.x + offset.x,
					mark.y + offset.y,
					mark.x + offset.x + p.cos(a) * diag,
					mark.y + offset.y + p.sin(a) * diag,
				)
				p.noStroke()
				p.fill(mark.fillColor)
				p.ellipse(mark.x + offset.x, mark.y + offset.y, mark.s, mark.s)
			} else if (mark.kind === "arc") {
				const a = mark.a + swing(loop, mark)
				p.noStroke()
				p.fill(mark.c1)
				p.arc(
					mark.x + offset.x,
					mark.y + offset.y,
					mark.s,
					mark.s,
					a - 0.01,
					a + p.PI + 0.01,
					p.OPEN,
				)
				p.fill(mark.c2)
				p.arc(
					mark.x + offset.x,
					mark.y + offset.y,
					mark.s,
					mark.s,
					a + p.PI,
					a + p.PI * 2,
					p.OPEN,
				)
			} else {
				p.noStroke()
				p.fill(mark.fillColor)
				p.push()
				p.translate(mark.x + offset.x, mark.y + offset.y)
				p.rotate(mark.rot + swing(loop, mark))
				for (let j = 0; j < mark.count; j++) {
					for (let i = 0; i < mark.count; i++) {
						if (mark.diamonds) {
							p.push()
							p.translate(mark.dx + i * mark.des, mark.dy + j * mark.des)
							p.rotate(p.PI * 0.25)
							p.rect(0, 0, mark.d, mark.d)
							p.pop()
						} else {
							p.ellipse(
								mark.dx + i * mark.des,
								mark.dy + j * mark.des,
								mark.d,
								mark.d,
							)
						}
					}
				}
				p.pop()
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "forms/forms_motion",
	})
}

new p5(sketch)
