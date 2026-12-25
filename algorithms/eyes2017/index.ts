import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 x 960
const DESIGN_SIZE = 960
const STAMPS = 10000

// eye1.png to eye18.png, in numeric order like the original's loop
const eyeUrls = Object.entries(
	import.meta.glob<string>("../../data/images/eyes/eye[0-9]*.png", {
		eager: true,
		query: "?url",
		import: "default",
	}),
)
	.sort(
		([a], [b]) => Number(a.replace(/\D/g, "")) - Number(b.replace(/\D/g, "")),
	)
	.map(([, url]) => url)

const sketch = (p: p5) => {
	let seed: number
	let eyes: p5.Image[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		eyes = await Promise.all(eyeUrls.map((url) => p.loadImage(url)))
		seed = p.floor(p.random(9999999))
		generate()
	}

	// Fisher-Yates shuffle driven by p.random, as in the original
	const shuffleArray = <T>(array: T[]): void => {
		for (let i = array.length; i > 1; i--) {
			const j = p.floor(p.random(i))
			const tmp = array[j]
			array[j] = array[i - 1]
			array[i - 1] = tmp
		}
	}

	// Ten thousand eye cut-outs; a noise field picks which photo lands where,
	// and stamps shrink near the border between two photos
	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(0)
		const unit = p.min(p.width, p.height) / DESIGN_SIZE
		const cc = eyes.length

		shuffleArray(eyes)

		// Noise detail was per Processing pixel
		const det = (p.random(0.002) * p.random(1)) / unit
		const des = p.random(1000)

		p.imageMode(p.CENTER)
		p.noStroke()
		for (let i = 0; i < STAMPS; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const n = p.noise(x * det + des, y * det + des, des)

			const val = (n * (cc + 0.99) * 2) % cc
			const mod = val % 1
			const image = eyes[p.floor(val)]
			const amp = 0.5 + p.cos(p.abs(mod * 2 - 1) * p.HALF_PI) * 0.5
			const sca = p.random(0.3) * p.random(0.5, 2) * amp * unit

			const ang = p.random(p.TWO_PI)
			p.random(5)
			p.push()
			p.translate(x, y)
			p.rotate(ang)
			p.image(image, 0, 0, image.width * sca, image.height * sca)
			p.pop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
			generate()
		},
		algorithmName: "eyes2017",
	})
}

new p5(sketch)
