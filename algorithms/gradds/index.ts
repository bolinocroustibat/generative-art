import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// One vertical gradient between two palette colors over a light gray ground

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const tone = (): p5.Color => {
		const c = p.color(getRandomColor(p, colors))
		c.setAlpha(p.random(p.random(256), 256))
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(230)
		p.noStroke()
		const w = p.width / 2
		const h = p.height / 2
		const top = tone()
		const bottom = tone()
		p.beginShape()
		p.fill(top)
		p.vertex(-w, -h)
		p.vertex(w, -h)
		p.fill(bottom)
		p.vertex(w, h)
		p.vertex(-w, h)
		p.endShape(p.CLOSE)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gradds",
	})
}

new p5(sketch)
