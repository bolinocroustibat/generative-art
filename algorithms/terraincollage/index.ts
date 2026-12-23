import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import forest1Url from "./forest1.jpg?url"
import forest2Url from "./forest2.jpg?url"
import forest3Url from "./forest3.jpg?url"
import sand1Url from "./sand1.jpg?url"
import sand2Url from "./sand2.jpg?url"
import sand3Url from "./sand3.jpg?url"
import water1Url from "./water1.jpg?url"
import water2Url from "./water2.jpg?url"
import water3Url from "./water3.jpg?url"

// The Processing sketch was 960 x 960; the short side of the canvas is 960 units
const REF_SHORT = 960

// A map collaged from 4000 photo scraps: water, sand or forest depending on noise height
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let water: p5.Image[] = []
	let sand: p5.Image[] = []
	let forest: p5.Image[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		const load = (urls: string[]): Promise<p5.Image[]> =>
			Promise.all(urls.map((url) => p.loadImage(url)))
		;[sand, forest, water] = await Promise.all([
			load([sand1Url, sand2Url, sand3Url]),
			load([forest1Url, forest2Url, forest3Url]),
			load([water1Url, water2Url, water3Url]),
		])
		seed = p.floor(p.random(9999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width, p.height) / REF_SHORT
		const W = p.width / unit
		const H = p.height / unit

		p.push()
		p.background(getRandomColor(p, colors))
		p.scale(unit)

		const det = p.random(0.01)
		const des = p.random(1000)

		p.imageMode(p.CENTER)
		p.rectMode(p.CENTER)
		p.noStroke()
		// As many scraps per area as the original
		const count = p.floor((4000 * W * H) / (REF_SHORT * REF_SHORT))
		for (let i = 0; i < count; i++) {
			const x = p.random(W)
			const y = p.random(H)
			const n = p.noise(x * det + des, y * det + des, des)
			const rnd = p.floor(p.random(3))
			let image = water[rnd]
			if (n > 0.4 && n < 0.5) image = sand[rnd]
			else if (n >= 0.5) image = forest[rnd]
			const sca = p.random(0.2) * p.random(0.5, 1)
			const ang = p.random(p.TWO_PI)
			const swd = p.random(5)
			const w = image.width * sca
			const h = image.height * sca

			p.push()
			p.translate(x, y)
			p.rotate(ang)
			// Drop shadow, always toward the lower right
			p.fill(0, p.random(40))
			p.rect(
				p.cos(-ang + p.PI * 0.25) * swd,
				p.sin(-ang + p.PI * 0.25) * swd,
				w,
				h,
			)
			p.image(image, 0, 0, w, h)
			p.pop()
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
			generate()
		},
		algorithmName: "terraincollage",
	})
}

new p5(sketch)
