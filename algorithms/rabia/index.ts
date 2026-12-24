import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import { drawPose } from "../../helpers/poses.ts"

// A crowd of colored stick figures, larger toward the bottom, drawn in a 960 x 960 space scaled to the canvas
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

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[Math.floor(v) % colors.length])
		const c2 = p.color(colors[Math.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, (v % 1) ** 0.6)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getColor(p.random(colors.length)))
		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.scale(p.max(p.width, p.height) / 960)
		p.translate(-480, -480)
		for (let i = 0; i < 200; i++) {
			let xx = p.random(960)
			let yy = p.random(960)
			xx -= xx % 32
			yy -= yy % 32
			const ss = 960 * 0.1 * (0.5 + yy / 960) * p.random(2)
			p.noStroke()
			const fillColor = p.color(rcol())
			fillColor.setAlpha(p.random(50))
			p.fill(fillColor)
			p.ellipse(xx, yy, ss, ss)
			p.strokeWeight(p.random(1, 8) * p.random(1))
			p.stroke(rcol())
			drawPose(p, xx, yy, ss, {
				arm: 0.08,
				armRange: [1, 1.3],
				hip: 0.05,
				hipRange: [1, 1.5],
				legsDown: true,
			})
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "rabia",
	})
}

new p5(sketch)
