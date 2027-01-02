import p5 from "p5"
import {
	getCanvasDimensions,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of triangulosss: the same triangles with a darker corner and soft shadows, over
// the dark gradient and the thin crosses. Each triangle turns about its center: a small one a
// whole turn per loop, a larger one swings back and forth at its own phase. The crosses stay.
// At time 0 it is the still's picture; it loops.

// Drawn in a 600 x 600 space, scaled to fit the canvas
const BASE = 600
// Triangles smaller than this radius make whole turns
const SMALL = 25

type Triangle = {
	x: number
	y: number
	corners: [number, number][]
	col: p5.Color
	dark: p5.Color
	turns: number
	swing: number
	offset: number
}

type Cross = { x: number; y: number; r: number; col: p5.Color }

const sketch = (p: p5) => {
	let seed: number
	let triangles: Triangle[] = []
	let crosses: Cross[] = []
	let w = BASE
	let h = BASE

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		seed = p.floor(p.random(999999))
		build()
	}

	const rgb = (): p5.Color =>
		p.color(p.random(256), p.random(256), p.random(256))

	// Adds up to m (m < 0 darkens) to each channel
	const mod = (c: p5.Color, m: number): p5.Color =>
		p.color(
			p.red(c) + p.random(m),
			p.green(c) + p.random(m),
			p.blue(c) + p.random(m),
		)

	// Shifts the HSB brightness (0 to 256)
	const bright = (c: p5.Color, v: number): p5.Color => {
		p.push()
		p.colorMode(p.HSB, 256, 256, 256)
		const a = p.color(p.hue(c), p.saturation(c), p.brightness(c) + v)
		p.pop()
		return a
	}

	// The still's random calls, in the same order; corners are stored about each center
	const build = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / BASE
		w = p.width / unit
		h = p.height / unit

		const palette = [rgb(), rgb()]
		const rcol = (): p5.Color => palette[p.floor(p.random(palette.length))]
		const count = p.round((100 * w * h) / (BASE * BASE))
		triangles = []
		for (let i = 0; i < count; i++) {
			const c = 3
			const ang = p.random(p.TWO_PI)
			const da = p.TWO_PI / c
			const x = p.random(w)
			const y = p.random(h)
			const r = p.random(5, 80)
			const col = rcol()
			const corners: [number, number][] = []
			for (let j = 0; j < c; j++) {
				corners.push([p.cos(ang + da * j) * r, p.sin(ang + da * j) * r])
			}
			const dark = bright(mod(col, -20), -10)
			const turns = r < SMALL ? 1 : 0
			triangles.push({ x, y, corners, col, dark, turns, swing: 0, offset: 0 })
		}

		crosses = []
		for (let i = 0; i < 50; i++) {
			const r = p.random(5) * p.random(1)
			const x = p.random(w)
			const y = p.random(h)
			crosses.push({ x, y, r, col: rcol() })
		}

		// Motion only, after all of the still's random calls
		for (const t of triangles) {
			const dir = p.random(1) < 0.5 ? -1 : 1
			const amp = p.random(0.3, 0.6)
			t.offset = p.random(p.TWO_PI)
			if (t.turns) t.turns = dir
			else t.swing = dir * amp
		}
	}

	p.draw = (): void => {
		const phase = loopPhase(p)
		const unit = p.min(p.width, p.height) / BASE
		p.clear()
		p.push()
		// Origin top left, in sketch units
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(unit)

		p.noStroke()
		p.beginShape()
		p.fill(20)
		p.vertex(0, 0)
		p.vertex(w, 0)
		p.fill(50)
		p.vertex(w, h)
		p.vertex(0, h)
		p.endShape(p.CLOSE)

		for (const t of triangles) {
			const a =
				t.turns * phase +
				t.swing * (Math.sin(phase + t.offset) - Math.sin(t.offset))
			p.push()
			p.translate(t.x, t.y)
			p.rotate(a)
			p.noFill()
			p.stroke(0, 8)
			for (let k = 6; k > 0; k--) {
				p.strokeWeight(k)
				p.beginShape()
				for (const [vx, vy] of t.corners) p.vertex(vx, vy)
				p.endShape(p.CLOSE)
			}
			p.noStroke()
			p.beginShape()
			for (let j = 0; j < t.corners.length; j++) {
				p.fill(j === 0 ? t.dark : t.col)
				p.vertex(t.corners[j][0], t.corners[j][1])
			}
			p.endShape(p.CLOSE)
			p.pop()
		}

		p.strokeCap(p.SQUARE)
		for (const { x, y, r, col } of crosses) {
			p.stroke(col)
			p.strokeWeight(r * 0.8)
			p.line(x - r, y - r, x + r, y + r)
			p.line(x - r, y + r, x + r, y - r)
		}
		p.strokeCap(p.ROUND)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "triangulosss_motion",
	})
}

new p5(sketch)
