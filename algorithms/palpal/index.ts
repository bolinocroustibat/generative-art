import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The Processing sketch was 960 px square
const BASE = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let start = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		start = p.millis()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	// The original redraws the whole scene every frame from the same seed and the clock
	p.draw = (): void => {
		if (colors.length === 0) return
		p.randomSeed(seed)

		const time = (p.millis() - start) * 0.001 * p.random(0.8, 4)
		const mtime = time % 1

		p.background(rcol())

		// Processing's ortho() with its default camera clipping planes
		const unit = p.min(p.width, p.height) / BASE
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		p.ortho(
			-p.width / 2,
			p.width / 2,
			-p.height / 2,
			p.height / 2,
			eyeZ / 10,
			eyeZ * 10,
		)
		p.scale(unit)

		p.rotateX(time * p.random(-0.1, 0.1))
		p.rotateY(time * p.random(-0.1, 0.1))
		p.rotateZ(time * p.random(-0.1, 0.1))

		// Wide colored rings around the camera
		for (let i = 0; i < 30; i++) {
			p.rotateX(time * p.random(-0.1, 0.1))
			p.rotateY(time * p.random(-0.1, 0.1))
			p.rotateZ(time * p.random(-0.1, 0.1))

			const res = 120
			p.noStroke()
			p.fill(rcol())
			const amp = BASE * p.random(0.05) * p.random(1)
			const r = BASE * p.random(1.8, 2)
			p.beginShape(p.TRIANGLES)
			for (let j = 0; j < res; j++) {
				const a1 = p.map(j, 0, res, 0, p.TAU)
				const a2 = p.map(j + 1, 0, res, 0, p.TAU)
				const x1 = p.cos(a1) * r
				const y1 = p.sin(a1) * r
				const x2 = p.cos(a2) * r
				const y2 = p.sin(a2) * r
				p.vertex(x1, y1, -amp)
				p.vertex(x1, y1, amp)
				p.vertex(x2, y2, amp)
				p.vertex(x1, y1, -amp)
				p.vertex(x2, y2, amp)
				p.vertex(x2, y2, -amp)
			}
			p.endShape()
		}

		// Star field on a sphere
		p.stroke(255)
		p.strokeWeight(1)
		const r = BASE * 1.6
		for (let i = 0; i < 200; i++) {
			const a1 = p.random(p.TAU)
			const a2 = p.acos(p.random(-1, 1))
			const xx = p.sin(a1) * p.sin(a2)
			const yy = p.sin(a1) * p.cos(a2)
			const zz = p.cos(a1)
			p.point(xx * r, yy * r, zz * r)
		}

		// Tunnel of shapes moving toward the camera
		const val = p.floor(time)
		const cc = p.floor(p.random(1, p.random(500)))
		const ss = (BASE * 2) / cc
		for (let i = 0; i < cc; i++) {
			p.fill(rcol())
			p.randomSeed(seed + (i - val) * 1000)
			p.push()
			p.translate(0, 0, (i + mtime - cc * 0.5) * ss * 2)
			let s = ss * p.random(40)
			if (i < 10) {
				s *= p.pow(p.map(mtime + i, 0, 10, 0, 1), 1.2)
			}

			if (i < 4) {
				const mm = p.pow(p.map(mtime + i, 0, 4, 0, 1), 1.6)
				p.stroke(255, 120 * (1 - mm))
				p.ellipse(0, 0, s * 10, s * 10)
			}

			p.stroke(255)
			if (p.random(1) < 0.8) {
				let amp = ss * 0.5
				if (i <= 3) amp *= p.map(i + mtime, 0, 4, 0, 1)
				if (p.random(1) < 0.5) p.line(0, 0, -amp, 0, 0, amp)
				else p.point(0, 0, 0)
			}

			const rnd = p.floor(p.random(8))
			if (rnd === 0) p.ellipse(0, 0, s, s)
			if (rnd === 1 || rnd === 2) {
				const sub = p.floor(p.random(3, 33))
				const amp = p.random(0.1, 0.9)
				const da = p.TAU / sub
				const ang = p.random(p.TAU) * time * p.random(-0.1, 0.1) * p.random(1)
				for (let j = 0; j < sub; j++) {
					const a1 = ang + j * da
					const a2 = ang + (j + amp) * da
					p.arc(0, 0, s, s, a1, a2)
				}
			}
			if (rnd === 3) {
				const sub = p.floor(p.random(3, 33))
				const da = p.TAU / sub
				const ang = p.random(p.TAU) * time * p.random(-0.1, 0.1) * p.random(1)
				const r1 = s * p.random(0.5)
				const r2 = s * p.random(0.5) * p.random(1)
				for (let j = 0; j < sub; j++) {
					const a1 = ang + j * da
					p.line(
						p.cos(a1) * r1,
						p.sin(a1) * r1,
						0,
						p.cos(a1) * r2,
						p.sin(a1) * r2,
						0,
					)
				}
			}
			if (rnd === 4) {
				const sub = p.floor(p.random(3, 33))
				const da = p.TAU / sub
				const ang = p.random(p.TAU) * time * p.random(-0.1, 0.1) * p.random(1)
				const r1 = s * p.random(0.5)
				const amp = ss * p.random(0.1, 0.9) * p.random(1)
				for (let j = 0; j < sub; j++) {
					const a1 = ang + j * da
					const x = p.cos(a1) * r1
					const y = p.sin(a1) * r1
					p.line(x, y, -amp, x, y, amp)
				}
			}
			p.pop()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
		},
		algorithmName: "palpal",
	})
}

new p5(sketch)
