import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import blurSource from "./blur.frag?raw"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let blur: p5.Shader

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		blur = p.createFilterShader(blurSource)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())
		p.push()
		// Drawn with the origin at the top-left corner
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()
		const ic = p.random(colors.length)
		const ac = p.random(0.2, 1.2)
		const cc = 100
		for (let i = 0; i < cc; i++) {
			p.random(p.width)
			p.random(p.height)
			const xx = p.width * p.random(0.45, 0.55)
			const yy = p.height * p.random(0.45, 0.55)
			const ss = p.width * (1 - i / cc) * 1.5
			p.fill(getColor(i * ac + ic))
			p.ellipse(xx, yy, ss, ss, 96)
		}
		p.pop()

		// Eight noise-modulated blur passes, horizontal then vertical
		const it = p.random(100)
		const dt = p.random(0.01)
		for (let i = 0; i < 8; i++) {
			blur.setUniform("time", it + i * dt)
			const blurAmp = 0.0001 + i * 0.0001
			blur.setUniform("direction", [blurAmp, 0])
			p.filter(blur)
			blur.setUniform("direction", [0, blurAmp])
			p.filter(blur)
		}
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[Math.floor(v) % colors.length])
		const c2 = p.color(colors[Math.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, (v % 1) ** 0.6)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "bluurrr",
	})
}

new p5(sketch)
