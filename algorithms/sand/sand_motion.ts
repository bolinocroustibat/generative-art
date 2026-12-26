import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space
const DESIGN_SIZE = 960

type Dune = {
	io: number
	mo: number
	ia: number
	ma: number
	amp: number
	aa: number
	mx1: number
	mx2: number
}

// Moving version of sand: the same dune, whose ridge ripples down the canvas (its wave moves by
// one full period per loop) while its width breathes back and forth. At time 0 it is the still's
// picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: p5.Color[] = []
	let dune: Dune | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		const palette = await getColorPalette()
		colors = palette.map((hex) => p.color(hex))
		seed = p.floor(p.random(999999))
		build()
	}

	const getColor = (value: number): p5.Color => {
		const v = p.abs(value) % colors.length
		const c1 = colors[p.floor(v % colors.length)]
		const c2 = colors[p.floor((v + 1) % colors.length)]
		return p.lerpColor(c1, c2, v % 1)
	}

	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		dune = {
			io: p.random(1),
			mo: p.random(1, 3.5),
			ia: p.random(1),
			ma: p.random(0, 3),
			amp: p.random(0.1, 0.3),
			aa: 0,
			mx1: 0,
			mx2: 0,
		}
		dune.aa = dune.amp * p.random(1) * p.random(0.5, 1)
		dune.mx1 = p.random(0.4, 0.6)
		dune.mx2 = p.random(0.4, 0.6)
	}

	p.draw = (): void => {
		if (!dune) return
		const d = dune
		const loop = loopPhase(p)
		// One full period of the wave per loop, and a width swing that is zero at time 0
		const io = d.io + loop
		const ia = d.ia + Math.sin(loop) * 1.5

		p.background(255)
		p.push()
		// Origin: top left corner
		p.translate(-p.width / 2, -p.height / 2)

		const w = p.width
		const h = p.height
		const dy = (2 * h) / DESIGN_SIZE
		const ridge = (y: number): number => {
			const v = y / h
			const a = d.amp + p.cos(ia + d.ma * v) * d.aa
			return w * (p.lerp(d.mx1, d.mx2, v) + p.cos(io + v * p.TWO_PI * d.mo) * a)
		}

		const right1 = getColor(colors.length * 0.2)
		const right2 = getColor(colors.length - 1)
		const left1 = getColor(0)
		const left2 = getColor(colors.length * 0.4)

		p.noStroke()
		p.beginShape(p.QUADS)
		for (let y1 = 0; y1 <= h; y1 += dy) {
			const y2 = y1 + dy
			const x1 = ridge(y1)
			const x2 = ridge(y2)

			p.fill(right1)
			p.vertex(x1, y1)
			p.vertex(x2, y2)
			p.fill(right2)
			p.vertex(w, y2)
			p.vertex(w, y1)

			p.fill(left1)
			p.vertex(x1, y1)
			p.vertex(x2, y2)
			p.fill(left2)
			p.vertex(0, y2)
			p.vertex(0, y1)

			for (const edge of [w, 0]) {
				p.fill(0, 0)
				p.vertex(x2, y2)
				p.fill(0, 10)
				p.vertex(edge, y2)
				p.fill(0, 20)
				p.vertex(edge, y1)
				p.fill(0, 10)
				p.vertex(x1, y1)
			}
		}
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "sand/sand_motion",
	})
}

new p5(sketch)
