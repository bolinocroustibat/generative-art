import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Spoke = {
	rx: number
	ry: number
	rz: number
	length: number
	stroke: p5.Color
	fill: p5.Color
	dash: number
	count: number
}

// How much a dash grows or shrinks at the crest of the wave
const PULSE = 0.6
// Wave crests travelling along a spoke in one loop
const WAVES = 3

// Moving version of consta: the star of dashed spokes makes a full turn around the vertical axis
// while it rocks back and forth, and waves of longer dashes run from the centre to the tips. The
// waves fade in from the still's even dashes and out again, so each loop starts and ends on the
// still's picture.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let spokes: Spoke[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const build = (): void => {
		p.noiseSeed(seed)
		p.randomSeed(seed)
		spokes = []

		// Unused grid count, kept so the random sequence stays the same
		p.random(120, 160)

		for (let i = 0; i < 30; i++) {
			const rx = p.random(p.TAU)
			const ry = p.random(p.TAU)
			const rz = p.random(p.TAU)
			const length = 960 * p.random(0.3, 0.5)
			const stroke = rcol()
			const fill = rcol()
			const dash = p.random(10, 20)
			const count = p.floor(p.random(length / dash))
			spokes.push({ rx, ry, rz, length, stroke, fill, dash, count })
		}
	}

	p.draw = (): void => {
		if (spokes.length === 0) return

		const loop = loopPhase(p)
		// Zero at the start of the loop, full at its middle
		const envelope = (1 - Math.cos(loop)) / 2

		p.background(0)
		p.lights()

		// Drawn in a 960 x 960 space centered on the canvas, scaled to it
		const unit = p.min(p.width, p.height) / 960
		p.push()
		p.scale(unit)
		p.rotateX(Math.sin(loop) * 0.35)
		p.rotateY(loop)

		for (const spoke of spokes) {
			const { length, dash, count } = spoke
			p.push()
			p.rotateX(spoke.rx)
			p.rotateY(spoke.ry)
			p.rotateZ(spoke.rz)
			p.stroke(spoke.stroke)
			p.line(0, 0, 0, length, 0, 0)

			p.noStroke()
			p.fill(spoke.fill)
			for (let j = 0; j < count; j++) {
				// j runs from the tip to the centre, so a wave on (j + phase) moves outward; 8 dashes per wave
				const pulse =
					1 + PULSE * envelope * Math.sin((j / 8) * p.TAU + WAVES * loop)
				for (let k = 0; k < 2; k++) {
					p.push()
					p.translate(
						p.map(j, 0, count, length - dash * 0.5, dash * 0.5),
						(k - 0.5) * dash * 1.2,
						0,
					)
					p.box(dash * 0.2 * pulse, dash * 0.5 * pulse, dash * 0.2 * pulse)
					p.pop()
				}
			}
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "consta/consta_motion",
	})
}

new p5(sketch)
