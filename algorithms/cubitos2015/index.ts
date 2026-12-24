import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// cubitos (2015): a lit grid of cubes colored by drifting noise, pushed toward the
// camera by their distance to the cursor. Clicking picks a new cube size and push.
// Without a mouse, a noise-driven virtual cursor wanders over the canvas.
// The Processing sketch was 800 x 400 (P3D)
const BASE_W = 800
const BASE_H = 400

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let background: p5.Color
	let palette: p5.Color[] = []
	let mt = 1
	let mz = 0.5
	let mouseUsed = false
	let unit = 1
	let w = BASE_W
	let h = BASE_H

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		w = p.width / unit
		h = p.height / unit
		// The original picked a new background every frame; the cubes hide most of it
		background = getRandomColor(p, colors)
		palette = colors.map((c) => p.color(c))
	}

	p.mouseMoved = (): void => {
		mouseUsed = true
	}

	p.mousePressed = (): void => {
		mouseUsed = true
		mt = p.floor(p.random(1, 10))
		mz = p.random(-2, 2)
	}

	p.draw = (): void => {
		if (!background) return
		const fc = p.frameCount
		let mx: number
		let my: number
		if (mouseUsed) {
			mx = p.mouseX / unit
			my = p.mouseY / unit
		} else {
			mx = w * p.noise(fc * 0.004, 10)
			my = h * p.noise(20, fc * 0.004)
		}

		p.background(background)
		p.lights()
		p.noStroke()
		p.push()
		// Processing coordinates: origin top left, in sketch units
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(unit)
		const tt = 10 * mt
		const det = 0.005
		const n = palette.length
		for (let j = 0; j < h; j += tt) {
			for (let i = 0; i < w; i += tt) {
				const col = p.noise((i + fc * 0.1) * det, (j + fc) * det) * n
				const k = p.floor(col)
				p.fill(p.lerpColor(palette[k % n], palette[(k + 1) % n], col % 1))
				const x = i + tt / 2
				const y = j + tt / 2
				const z = p.noise(i + fc * 0.007, j + fc * 0.007) * tt * 0.6
				const zz = p.dist(x, y, mx, my) * mz
				p.push()
				p.translate(x, y, z + zz)
				p.box(tt)
				p.pop()
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cubitos2015",
	})
}

new p5(sketch)
