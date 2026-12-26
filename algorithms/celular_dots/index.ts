import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The original loads a "Chivo Light" font but never draws text, so no font here.
// Its colors are random RGB values built in code, so no palette either.
const sketch = (p: p5) => {
	let seed: number
	let canvas: HTMLCanvasElement

	// Radial blur state: it runs over several frames on the device pixels
	let blurRow = -1
	let blurAmp = 5
	let buffer: number[] | Uint8ClampedArray | null = null

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		canvas = (p.drawingContext as CanvasRenderingContext2D).canvas
		seed = p.floor(p.random(999999))
		generate()
	}

	const rampColor = (
		c1: p5.Color,
		c2: p5.Color,
		c3: p5.Color,
		c4: p5.Color,
		v: number,
	): p5.Color => {
		if (v < 0.3) return p.lerpColor(c1, c2, p.map(v, 0, 0.3, 0, 1))
		if (v < 0.8) return p.lerpColor(c2, c3, p.map(v, 0.3, 0.8, 0, 1))
		return p.lerpColor(c3, c4, p.map(v, 0.8, 1, 0, 1))
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		canvas.dataset.done = "false"
		p.loop()

		// The original is 960 x 960
		const unit = p.min(p.width, p.height) / 960

		p.background(240)
		p.noStroke()
		const dots = p.floor((10000 * p.width * p.height) / (960 * unit) ** 2)
		for (let i = 0; i < dots; i++) {
			const x = p.random(p.width)
			const y = p.random(p.height)
			const s = p.random(20) * unit
			p.fill(p.random(170, 190), 5)
			p.ellipse(x, y, s, s)
		}

		p.push()
		p.translate(p.width / 2, p.height / 2)
		p.rotate(p.random(p.TWO_PI))

		const randomColor = (): p5.Color =>
			p.color(p.random(256), p.random(256), p.random(256))
		const cols = [randomColor(), randomColor(), randomColor(), randomColor()]
		const nc = randomColor()
		for (let i = 0; i < cols.length; i++) {
			cols[i] = p.lerpColor(cols[i], nc, p.random(0.2))
			cols[i] = p.lerpColor(cols[i], p.color(0), i * 0.05)
		}

		const sepUnits = p.random(10, 200 * p.random(0.2, 1))
		const sep = sepUnits * unit
		// ss in the original, unused
		p.random(1)
		p.random(1)
		let inv = true
		const det = p.random(0.01) / unit
		const extent = p.max(p.width, p.height)
		const reach = p.dist(0, 0, p.width, p.height) * 0.5 + sep * 2
		const alpha = p.map(sepUnits, 180, 0, 10, 40)
		for (let j = -extent; j < extent; j += sep * 0.866) {
			inv = !inv
			for (let i = -extent; i < extent; i += sep) {
				const an = p.noise(i * det, j * det) * p.TWO_PI * 2
				const d = sep * 0.1
				const x = inv ? i + sep * 0.5 : i + p.cos(an) * d
				const y = j + p.sin(an) * d
				const dist = p.dist(0, 0, x, y) / (960 * unit * 1.4)
				const s = sep * p.random(0.85, 1.15)
				// Cells outside the canvas are skipped once their random call is made
				if (p.dist(0, 0, x, y) > reach) continue
				p.noStroke()
				const c = rampColor(cols[0], cols[1], cols[2], cols[3], dist)
				p.fill(p.red(c), p.green(c), p.blue(c), alpha)
				p.ellipse(x, y, s, s)
				const sUnits = s / unit
				for (let k = 0; k < sepUnits * 0.8; k++) {
					const sss = p.map(k, 0, sUnits * 0.8, s * 0.9, s * 0.2)
					p.ellipse(x, y, sss, sss)
				}
				p.stroke(10, 30)
				p.ellipse(x, y, s * 0.2, s * 0.2)
			}
		}
		p.pop()

		// radialBlur(5), in device pixels
		blurAmp = 5 * unit * p.pixelDensity()
		p.loadPixels()
		buffer = p.pixels
		blurRow = 0
	}

	p.draw = (): void => {
		if (blurRow < 0 || !buffer) return
		const data = buffer
		const pw = p.width * p.pixelDensity()
		const ph = p.height * p.pixelDensity()
		const diag = Math.hypot(pw, ph)
		const amp = blurAmp
		const start = performance.now()
		// In place like the original get()/set(), so blurred pixels feed the next ones
		while (blurRow < ph && performance.now() - start < 60) {
			const j = blurRow
			for (let i = 0; i < pw; i++) {
				const dist = (Math.hypot(i - pw / 2, j - ph / 2) / (diag * 0.5)) ** 1.8
				const cc = Math.max(0, Math.floor(dist * amp))
				if (cc === 0) continue
				let r = 0
				let g = 0
				let b = 0
				let div = 0
				for (let yy = -cc; yy <= cc; yy++) {
					const y = j + yy
					if (y < 0 || y >= ph) continue
					for (let xx = -cc; xx <= cc; xx++) {
						const x = i + xx
						if (x < 0 || x >= pw) continue
						const dd = xx === 0 && yy === 0 ? 1 : Math.hypot(xx, yy) / amp
						const index = (y * pw + x) * 4
						r += data[index] * dd
						g += data[index + 1] * dd
						b += data[index + 2] * dd
						div += dd
					}
				}
				const index = (j * pw + i) * 4
				data[index] = r / div
				data[index + 1] = g / div
				data[index + 2] = b / div
				data[index + 3] = 255
			}
			blurRow++
		}
		p.updatePixels()
		if (blurRow >= ph) {
			blurRow = -1
			buffer = null
			p.noLoop()
			canvas.dataset.done = "true"
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "celular_dots",
	})
}

new p5(sketch)
