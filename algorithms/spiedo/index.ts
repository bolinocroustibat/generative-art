import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in an 800 x 800 space seen from 400 units away; drag to orbit
const SPACE = 800
const RES = 10000

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
	}

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = Math.abs(value) % n
		const c1 = p.color(colors[Math.floor(v) % n])
		const c2 = p.color(colors[Math.floor(v + 1) % n])
		return p.lerpColor(c1, c2, (v % 1) ** 0.6)
	}

	// A spiral that wobbles in and out of the plane, turning over time
	p.draw = (): void => {
		if (colors.length === 0) return
		const time = p.millis() * 0.001
		const rotTime1 = time * 0.4
		const rotTime2 = time * 0.2
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const fov = p.PI / p.random(1, 3)
		const viewHeight = p.height * (SPACE / p.min(p.width, p.height))
		const cameraZ = viewHeight / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 10, cameraZ * 10)
		p.camera(0, 0, 400, 0, 0, 0, 0, 1, 0)
		p.orbitControl()

		p.background(40)
		p.blendMode(p.ADD)

		const endAngle = p.PI * p.random(20)
		const initRadius = SPACE * p.random(0.1)
		const endRadius = SPACE * p.random(0.4, 0.6)
		const powRadius = p.random(0.5, 2)
		const endOsc = p.PI * p.random(400)
		const initAmp = SPACE * p.random(0.01)
		const endAmp = SPACE * p.random(0.05)
		const dc = p.random(0.2) * p.random(1)

		p.strokeWeight((2 * p.min(p.width, p.height)) / SPACE)
		p.noFill()
		p.stroke(getRandomColor(p, colors))
		p.beginShape()
		for (let i = 0; i < RES; i++) {
			const v = i / RES
			const angle = endAngle * v + rotTime1
			const radius = p.lerp(initRadius, endRadius, v ** powRadius)
			const osc = endOsc * v + rotTime2
			const amp = p.lerp(initAmp, endAmp, v)
			const osc2 = Math.sin(osc) * amp
			const r = radius + osc2
			p.stroke(getColor(dc * i + time))
			p.vertex(Math.cos(angle) * r, Math.sin(angle) * r, Math.cos(osc) * amp)
		}
		p.endShape()
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
		},
		algorithmName: "spiedo",
	})
}

new p5(sketch)
