import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Segment count of a cone grows with its radius like the original, up to this cap
const MAX_RESOLUTION = 720

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let back = ""

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// rcol() redrawn while it hits an excluded color, as long as another color is left
	const rcolExcept = (excluded: string[]): string => {
		let c = rcol()
		if (colors.every((color) => excluded.includes(color))) return c
		while (excluded.includes(c)) c = rcol()
		return c
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		back = rcol()
		p.background(back)

		const fov = p.PI / p.random(2.6, 3.6)
		const cameraZ = p.height / 2.0 / p.tan(fov / 2.0)
		p.perspective(fov, p.width / p.height, cameraZ / 10.0, cameraZ * 10.0)

		// The original canvas was square: sizes follow the height, which drives the camera
		const size = p.height
		const s = size * 2
		p.noStroke()
		const des = p.random(10000)
		const det = p.random(0.01) * (3250 / size)
		const det2 = p.random(0.005) * p.random(0.3, 1) * (3250 / size)
		const des1 = p.random(10000000)
		const des2 = p.random(10000000)
		const des3 = p.random(10000000)
		const cc = p.floor(p.random(20, 200))
		let pwr = p.random(1, 2)
		if (p.random(1) < 0.5) pwr = p.random(0.5, 1)
		for (let i = 0; i < cc; i++) {
			const xx = p.random(-s, s)
			const yy = p.random(-s, s)
			const zz = p.random(-s * 1.2, 0)
			let noi = p.noise(des + xx * det, des + yy * det, des + zz * det)
			if (noi < 0.4) continue
			noi = p.pow(p.map(noi, 0.4, 1, 0, 1), pwr)
			p.push()
			p.translate(xx, yy, zz)
			p.rotateX(
				p.noise(des1 + xx * det2, des1 + yy * det2, des1 + zz * det2) *
					p.TAU *
					2,
			)
			p.rotateY(
				p.noise(des2 + xx * det2, des2 + yy * det2, des2 + zz * det2) *
					p.TAU *
					2,
			)
			p.rotateZ(
				p.noise(des3 + xx * det2, des3 + yy * det2, des3 + zz * det2) *
					p.TAU *
					2,
			)
			const ss = size * 1.2 * noi * p.random(0.8, 1)
			const hh = ss * 1.2
			cono(ss, hh)
			p.pop()
		}
	}

	const cono = (s: number, h: number): void => {
		const r = s * 0.5
		const mh = h * 0.5
		const res = p.floor(p.constrain(r * p.PI * 2, 4, MAX_RESOLUTION))
		const da = p.TAU / res
		const c1 = rcolExcept([back])
		const c2 = rcolExcept([c1, back])

		p.fill(c1)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < res; i++) {
			const a = da * i
			p.vertex(p.cos(a) * r, p.sin(a) * r, -mh)
			p.vertex(p.cos(a + da) * r, p.sin(a + da) * r, -mh)
			p.vertex(0, 0, mh)
		}
		p.endShape()

		p.fill(c2)
		p.beginShape(p.TRIANGLES)
		for (let i = 0; i < res; i++) {
			const a = da * i
			p.vertex(p.cos(a) * r, p.sin(a) * r, -mh)
			p.vertex(p.cos(a + da) * r, p.sin(a + da) * r, -mh)
			p.vertex(0, 0, -mh)
		}
		p.endShape()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "conitos",
	})
}

new p5(sketch)
