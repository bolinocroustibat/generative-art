import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of colcha: the same quilt of swirl rosettes. Each rosette turns slowly around
// its centre, neighbours in opposite directions, by a whole number of its two-slice pattern
// periods per loop (about a third of a radian), so its swirl seems to flow in or out. Each
// rosette is built once as a model. At time 0 it is the still's picture; it loops.

// Target turn of a rosette over one loop, in radians, rounded to whole pattern periods
const TURN = 0.35

type Rosette = {
	x: number
	y: number
	turn: number
	model: p5.Geometry
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rosettes: Rosette[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = p.color(colors[Math.floor(v) % n])
		const c2 = p.color(colors[Math.floor(v + 1) % n])
		return p.lerpColor(c1, c2, (v % 1) ** 0.6)
	}

	// Spends the random calls in the still's order and builds one model per rosette
	const build = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		for (const r of rosettes) p.freeGeometry(r.model)
		rosettes = []

		const cc = p.floor(p.random(6, 15))
		const ss = p.width / (cc + 1)
		const rows = Math.ceil(p.height / ss)

		const desCol1 = p.random(1000)
		const detCol1 = (p.random(0.0005, 0.0018) * 0.5 * 960) / p.width
		const desCol2 = p.random(1000)
		const detCol2 = (p.random(0.0005, 0.0018) * 0.5 * 960) / p.width

		for (let j = -1; j <= rows; j++) {
			for (let i = -1; i <= cc; i++) {
				const xx = (i + 0.5 + p.random(-0.08, 0.08) * p.random(0.5, 1)) * ss
				const yy = (j + 0.5 + p.random(-0.08, 0.08) * p.random(0.5, 1)) * ss
				for (let k = 0; k < 3; k++) p.random()
				const div = p.floor(p.random(12, p.random(20, 120))) * 2
				const amp = p.random(2, 3.2)

				let c1 = getColor(
					p.noise(desCol1 + xx * detCol1, desCol1 + yy * detCol1) *
						colors.length *
						3,
				)
				let c2 = getColor(
					p.noise(desCol2 + xx * detCol2, desCol2 + yy * detCol2) *
						colors.length *
						3,
				)
				c1 = p.lerpColor(c1, p.color(0), p.random(0.1))
				c2 = p.lerpColor(c2, p.color(255), p.random(0.1))

				const dir = p.floor(p.random(2)) * 2 - 1
				const ax = p.random(0.1, 0.2) * p.PI
				const des = p.random(0.2, 0.4)
				const model = p.buildGeometry(() => {
					p.noStroke()
					for (let k = 0; k < div; k++) {
						const a = (p.TWO_PI / div) * k
						p.fill(k % 2 === 0 ? c1 : c2)
						p.push()
						p.rotate(a * dir)
						p.rotateY(ax)
						p.arc(
							ss * des,
							0,
							ss * 0.5 * amp,
							ss * 0.5 * amp,
							p.PI * dir,
							p.PI + p.PI * dir,
							p.PIE,
							24,
						)
						p.pop()
					}
				})
				p.random()

				// The pattern repeats every two slices; neighbours turn in opposite directions
				const period = (p.TWO_PI / div) * 2
				const steps = Math.max(1, Math.round(TURN / period))
				const sign = (i + j) % 2 === 0 ? 1 : -1
				rosettes.push({
					x: xx + ss * 0.5,
					y: yy + ss * 0.5,
					turn: steps * period * sign,
					model,
				})
			}
		}
	}

	p.draw = (): void => {
		const phase = loopPhase(p)
		p.background(0)
		p.noStroke()
		p.push()
		// Top-left origin, Y down
		p.translate(-p.width / 2, -p.height / 2)
		for (const r of rosettes) {
			p.push()
			p.translate(r.x, r.y)
			p.rotate((phase / p.TWO_PI) * r.turn)
			p.model(r.model)
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "colcha/colcha_motion",
	})
}

new p5(sketch)
