import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 800 x 400
const BASE_W = 800
const BASE_H = 400

// noiseCheto (2014): a plain grayscale Perlin noise field at a random scale. The
// original returned right after drawing it; the map markers and labels below that
// return (and the Helvetica font they used) never ran, so they are not ported.
const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const ns1 = p.random(0.0001, 0.005)
		p.noiseSeed(p.floor(p.random(99999999)))
		const img = p.createImage(p.width, p.height)
		img.loadPixels()
		for (let j = 0; j < p.height; j++) {
			for (let i = 0; i < p.width; i++) {
				const val = p.noise((i / unit) * ns1, (j / unit) * ns1)
				const c = Math.min(255, Math.floor(val * 256))
				const k = (j * p.width + i) * 4
				img.pixels[k] = c
				img.pixels[k + 1] = c
				img.pixels[k + 2] = c
				img.pixels[k + 3] = 255
			}
		}
		img.updatePixels()
		p.image(img, 0, 0)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "noisecheto",
	})
}

new p5(sketch)
