import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of moley: the same five sunburst fans laid over each other. Each fan turns
// around its center by a third of a period of its pattern (the 20 rays of one segment) and back,
// some clockwise, some counterclockwise, so the moiré between them keeps shifting. At time 0 it is the
// still's picture; it loops.

const SEG = 20

type Fan = {
	cx: number
	cy: number
	div: number
	a: number
	ap: number
	c1: p5.Color
	c2: p5.Color
	dir: number
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ready = false
	let background: p5.Color
	let fans: Fan[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		// WEBGL for per-vertex fill gradients
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		background = rcol()
		fans = []
		for (let j = 0; j < 5; j++) {
			const cx = p.width * p.random(0.3, 0.7)
			const cy = p.height * p.random(0.3, 0.7)
			const div = p.floor(p.random(2, 10))
			const a = p.random(p.TWO_PI)
			rcol() // a fill overridden per vertex
			const c1 = rcol()
			const c2 = p.lerpColor(c1, rcol(), 0.2)
			const ap = p.random(0.1, 0.9)
			fans.push({ cx, cy, div, a, ap, c1, c2, dir: 1 })
		}
		// Motion only, after all of the still's random calls
		for (const f of fans) f.dir = p.random(1) < 0.5 ? -1 : 1
		ready = true
	}

	// One fan as a single triangle list around (0, 0): its rays never overlap each other
	const drawFan = (f: Fan): void => {
		const r = p.max(p.width, p.height) * 0.9
		const cc = f.div * SEG
		const da = p.TWO_PI / cc
		const amp = (p.TWO_PI / cc) * 0.5
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < cc; i++) {
			const aa = p.sin(p.map(i % SEG, 0, SEG, 0, p.PI)) * f.ap
			const a1 = f.a + da * i - amp * aa
			const a2 = f.a + da * i + amp * aa
			p.fill(f.c1)
			p.vertex(0, 0)
			p.fill(f.c2)
			p.vertex(p.cos(a1) * r, p.sin(a1) * r)
			p.vertex(p.cos(a2) * r, p.sin(a2) * r)
		}
		p.endShape()
	}

	p.draw = (): void => {
		if (!ready) return
		const phase = loopPhase(p)
		p.background(background)
		p.noStroke()
		for (const f of fans) {
			p.push()
			p.translate(f.cx - p.width / 2, f.cy - p.height / 2)
			// A third of a pattern period out and back: two thirds of the travel of one period
			p.rotate(((p.TAU / f.div) * (1 - Math.cos(phase)) * f.dir) / 6)
			drawFan(f)
			p.pop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "moley_motion",
	})
}

new p5(sketch)
