import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Forty fans of triangles, each split into uneven angular slices that fade
// from a colored rim to a transparent center

type Angle = { a1: number; a2: number }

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

	// Random color first, then its alpha
	const tone = (alpha: () => number): p5.Color => {
		const c = p.color(getRandomColor(p, colors))
		c.setAlpha(alpha())
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#d1ccc2")
		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.noStroke()

		for (let j = 0; j < 40; j++) {
			const start = p.random(p.TAU)
			const angles: Angle[] = [{ a1: start, a2: start + p.TAU }]

			const sub = p.int(p.random(8, 40))
			for (let i = 0; i < sub; i++) {
				const ind = p.int(p.random(angles.length))
				const a = angles[ind]
				const ma = p.lerp(a.a1, a.a2, p.random(0.4, 0.6))
				angles.push({ a1: a.a1, a2: ma })
				angles.push({ a1: ma, a2: a.a2 })
				angles.splice(ind, 1)
			}

			const cx = p.width * p.random(0.0, 1.0)
			const cy = p.height * p.random(0.0, 1.0)
			const amp = p.max(p.width, p.height) * 0.4
			for (const a of angles) {
				p.beginShape()
				p.fill(tone(() => p.random(255)))
				p.vertex(cx + p.cos(a.a1) * amp, cy + p.sin(a.a1) * amp)
				p.vertex(cx + p.cos(a.a2) * amp, cy + p.sin(a.a2) * amp)
				p.fill(tone(() => 0))
				p.vertex(cx, cy)
				p.endShape()
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gradcity",
	})
}

new p5(sketch)
