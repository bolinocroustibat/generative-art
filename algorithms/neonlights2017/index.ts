import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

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

	const getColor = (value: number): p5.Color => {
		const n = colors.length
		const v = p.abs(value) % n
		const c1 = p.color(colors[p.floor(v % n)])
		const c2 = p.color(colors[p.floor((v + 1) % n)])
		return p.lerpColor(c1, c2, v % 1)
	}

	// Morphs between sine, square, triangle and saw as wave goes from 0 to 4
	const waveShape = (waveIn: number, freqIn: number): number => {
		const freq = freqIn < 0 ? 1 - p.abs(freqIn) : freqIn
		const wave = p.abs(waveIn)
		const form = p.floor(wave % 4)
		const mix = wave % 1
		const sine = p.sin(freq * p.TWO_PI) * 0.5 + 0.5
		const quad = p.floor(((freq + 0.5) % 1) * 2)
		const tri = p.abs(1 - ((freq + 0.75) % 1) * 2)
		const saw = (freq + 0.5) % 1
		if (form === 0) return p.lerp(sine, quad, mix)
		if (form === 1) return p.lerp(quad, tri, mix)
		if (form === 2) return p.lerp(tri, saw, mix)
		return p.lerp(saw, sine, mix)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)
		p.noStroke()
		p.rectMode(p.CENTER)

		// The original is 920 x 920
		const size = p.min(p.width, p.height)
		const unit = size / 920

		let x = p.width / 2
		let y = p.height / 2
		let s = p.random(size * 0.5, size)
		let dir = p.random(p.TWO_PI)
		let rot = p.random(p.TWO_PI)
		const vel = p.random(1.0) * p.random(0.2, 1) * unit
		const ms = p.random(0.986, 0.999)
		const mr = p.random(-0.02, 0.02)
		let wave = p.random(10)
		let freq = p.random(10)
		const mw = p.random(-0.1, 0.1) * p.random(1)
		const mf = p.random(-0.1, 0.1) * p.random(1.2) * p.random(1)
		const mdr = p.random(0.02)
		const form = p.floor(p.random(2))

		while (s > 0.5 * unit) {
			x += p.cos(dir) * vel
			y += p.sin(dir) * vel
			s *= ms
			rot += mr
			dir += p.random(-mdr, mdr)
			wave += mw
			freq += mf
			p.push()
			p.translate(x, y)
			p.rotate(rot)
			const c = getColor(waveShape(wave, freq) * colors.length + 4)
			c.setAlpha(120)
			p.fill(c)
			if (form === 0) p.rect(0, 0, s, s)
			else p.ellipse(0, 0, s, s)
			p.pop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "neonlights2017",
	})
}

new p5(sketch)
