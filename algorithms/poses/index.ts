import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { drawPose } from "../../helpers/poses.ts"

// Twenty stick figures on translucent discs snapped to a 32 grid, drawn in a 960 x 960 space scaled to the canvas
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.scale(p.max(p.width, p.height) / 960)
		p.translate(-480, -480)
		const ss = 960 * 0.1
		for (let i = 0; i < 20; i++) {
			let xx = p.random(960)
			let yy = p.random(960)
			xx -= xx % 32
			yy -= yy % 32
			p.noStroke()
			const fillColor = p.color(rcol())
			fillColor.setAlpha(50)
			p.fill(fillColor)
			p.ellipse(xx, yy, ss, ss)
			p.strokeWeight(p.random(1, 4))
			p.stroke(0)
			drawPose(p, xx, yy, ss, {
				arm: 0.1,
				armRange: [1, 2],
				hip: 0.07,
				hipRange: [1, 2],
				legsDown: false,
			})
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "poses",
	})
}

new p5(sketch)
