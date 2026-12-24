import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a 960 x 960 space, scaled to cover the canvas.
const SPACE = 960
// Vertices per stroked chunk: the color drifts slowly along a path, so each chunk takes the color of its first vertex.
const CHUNK = 12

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

	const getColor = (v: number, alpha: number): p5.Color => {
		v = p.abs(v) % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		const c = p.lerpColor(c1, c2, (v % 1) ** 0.9)
		c.setAlpha(alpha)
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		p.blendMode(p.BLEND)
		p.background(0)
		p.blendMode(p.ADD)

		p.push()
		const view = p.max(p.width, p.height) / SPACE
		p.translate((p.width - SPACE * view) / 2, (p.height - SPACE * view) / 2)
		p.scale(view)
		p.strokeWeight(1 / view)

		const sx = SPACE * 0.5
		const sy = SPACE * 0.5
		const s = SPACE * 0.02
		p.noFill()
		const det = p.random(0.008, 0.01) * 0.3
		const amp = p.random(10, 14) * 1.4
		const off = seed

		for (let j = 0; j < 900; j++) {
			const alp = p.random(10, 16) * 2.4
			let aa = p.random(p.TWO_PI)
			let xx = sx + p.cos(aa) * s * 0.5 * p.random(90)
			let yy = sy + p.sin(aa) * s * 0.5 * p.random(90)
			const ia = p.noise(xx * det + off, yy * det)
			let velRot = p.random(2, 6)
			if (p.random(1) < 0.5) velRot *= -1
			const ic = p.random(colors.length)
			const dc = p.random(0.002, 0.003)

			for (let i = 0; i < 600; i += CHUNK) {
				p.stroke(getColor(ic + dc * i, alp))
				p.beginShape()
				for (let k = i; k <= p.min(i + CHUNK, 599); k++) {
					p.vertex(xx, yy)
					if (k === i + CHUNK) break
					aa +=
						((p.noise(xx * det + off, yy * det + off) - ia) * 2 - 1) * velRot
					xx += p.cos(aa) * amp
					yy += p.sin(aa) * amp
				}
				p.endShape()
			}
		}
		p.pop()
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "bababa",
	})
}

new p5(sketch)
