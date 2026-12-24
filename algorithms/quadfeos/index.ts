import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// quadFeos (2014): a square split into quarters until there are two hundred pieces,
// each filled with concentric squares fading between two palette colors, then a
// pixel grain, a light veil and a few dots.
// The original's 500 passes of filter(BLUR, 0.3) round to a radius-1 kernel that
// leaves the image unchanged, so the port skips them.
// The Processing sketch was 800 x 800
const BASE = 800

type Quad = [number, number, number]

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

	const noisee = (): void => {
		p.loadPixels()
		const pixels = p.pixels
		for (let i = 0; i < pixels.length; i += 4) {
			const bri = p.random(5)
			pixels[i] += bri
			pixels[i + 1] += bri
			pixels[i + 2] += bri
		}
		p.updatePixels()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width, p.height) / BASE
		const w = p.width / unit
		const h = p.height / unit
		p.background(rcol())

		// The square covers the whole canvas from its top left corner
		const quads: Quad[] = [[0, 0, p.max(w, h)]]
		while (quads.length < 200) {
			for (let i = 0; i < quads.length; i++) {
				if (p.random(1) < 0.3) {
					const [x, y, size] = quads[i]
					const t = size / 2
					quads.splice(i, 1)
					quads.push([x, y, t], [x + t, y, t], [x, y + t, t], [x + t, y + t, t])
				}
			}
		}

		p.push()
		p.scale(unit)
		p.rectMode(p.CENTER)
		p.noStroke()
		const cc = 50
		for (const [qx, qy, t] of quads) {
			const x = qx + t / 2
			const y = qy + t / 2
			const col = p.color(rcol())
			const col2 = p.color(rcol())
			for (let j = 0; j <= cc; j++) {
				p.fill(p.lerpColor(col, col2, p.constrain(p.map(j, 1, cc, 0, 1), 0, 1)))
				const tt = t - (j / cc) * t
				p.rect(x, y, tt, tt)
			}
		}
		p.pop()
		noisee()

		p.push()
		p.scale(unit)
		p.rectMode(p.CORNER)
		p.fill(250, 20)
		p.noStroke()
		p.rect(0, 0, w, h)
		for (let i = 0; i < 40; i++) {
			p.fill(rcol())
			const t = p.random(3, 10)
			p.circle(p.random(w), p.random(h), t)
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "quadfeos",
	})
}

new p5(sketch)
