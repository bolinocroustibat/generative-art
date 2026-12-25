import p5 from "p5"
import brush02 from "../../data/images/brush/brush02b.png?url"
import brush01 from "../../data/images/eye2020/eye1.png?url"
import { loadImages, withAlpha } from "../../helpers/ciruela.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let brushes: p5.Image[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		brushes = await loadImages(p, [brush01, brush02])
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.blendMode(p.BLEND)
		p.background(0)
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.imageMode(p.CENTER)
		p.noStroke()
		// Unused noise settings, drawn to keep the random sequence
		for (let i = 0; i < 6; i++) p.random(1)
		p.blendMode(p.ADD)
		for (let i = 0; i < 1000; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.width * p.random(0.1, 0.2) * 3 * p.random(0.4, 1)
			p.tint(
				withAlpha(p, getRandomColor(p, colors), p.random(80) * p.random(1)),
			)
			p.random(1)
			const aux = brushes[p.floor(p.random(brushes.length))]
			p.image(aux, x, y, s, s)
		}
		p.blendMode(p.BLEND)
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cirtexrot",
	})
}

new p5(sketch)
