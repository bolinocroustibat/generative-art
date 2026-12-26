import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Radius of the circle each noise field travels in one loop
const DRIFT = 0.6

const CORNERS: [number, number][] = [
	[-0.3, -0.3],
	[0.3, -0.3],
	[0.3, 0.3],
	[-0.3, 0.3],
]

// Moving version of op: the same checkerboard, with the small corner squares switched on and off
// by four noise fields that each travel along a circle starting at the still's sample, so the
// squares flip in rolling patches. At time 0 it is the still's picture; it loops seamlessly.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let backgroundColor: p5.Color | null = null
	let fields: [number, number][] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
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
		backgroundColor = getRandomColor(p, colors)
		p.random(12, 30) // a cell count is drawn, then forced to 30
		fields = []
		for (let k = 0; k < 4; k++) {
			fields.push([p.random(10000), p.random(0.05)])
		}
	}

	p.draw = (): void => {
		if (!backgroundColor) return

		const loop = loopPhase(p)
		// Offsets along the circle: zero at time 0
		const along = Math.sin(loop) * DRIFT
		const across = (Math.cos(loop) - 1) * DRIFT

		p.background(backgroundColor)
		const cc = 30
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)

		p.noStroke()
		p.rectMode(p.CENTER)
		for (let j = -1; j <= rows; j++) {
			for (let i = -1; i <= cc; i++) {
				const xx = ss * (i + 0.5)
				const yy = ss * (j + 0.5)

				p.fill((i + j) % 2 === 0 ? 0 : 255)
				p.rect(xx, yy, ss, ss)

				p.fill((i + j) % 2 === 1 ? 0 : 255)
				for (let k = 0; k < 4; k++) {
					const [des, det] = fields[k]
					if (p.noise(des + i * det + along, des + j * det, across) < 0.5) {
						p.rect(
							xx + ss * CORNERS[k][0],
							yy + ss * CORNERS[k][1],
							ss * 0.2,
							ss * 0.2,
						)
					}
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "op/op_motion",
	})
}

new p5(sketch)
