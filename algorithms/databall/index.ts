import p5 from "p5"
import {
	applyProcessingFilter,
	createProcessingFilter,
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import postSource from "./post.frag?raw"

// Processing sketch was 640 x 640 (P3D); everything is drawn in those units
const BASE = 640
const ARC_DETAIL = 64
// "Stockholm Mono" is not available: a system monospace stands in
const FONT = 'Menlo, Monaco, "Courier New", monospace'

// dataBall (2015): a white wireframe ball of rings, arcs, spokes and tick marks in
// random right-angle orientations, spinning faster and faster, with a ruler, the seed
// as a label, and a chromatic, scanlined, vignetted post pass. A new ball every two
// seconds.
const sketch = (p: p5) => {
	let seed = 0
	let millis = 0
	let post: p5.Shader
	let label: p5.Graphics
	let labelSeed = -1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		p.frameRate(60)
		const fov = p.PI / 2
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 10, cameraZ * 10)
		post = createProcessingFilter(p, postSource)
		label = p.createGraphics(200, 24)
		label.pixelDensity(3)
		seed = p.floor(p.random(9999999))
	}

	// Processing's arc and ellipse with noFill: only the curve, as a polyline
	const arcLine = (r: number, a1: number, a2: number): void => {
		if (a2 < a1) return
		const stop = p.min(a2, a1 + p.TWO_PI)
		const steps = p.max(2, p.ceil((ARC_DETAIL * (stop - a1)) / p.TWO_PI))
		let px = p.cos(a1) * r
		let py = p.sin(a1) * r
		for (let i = 1; i <= steps; i++) {
			const a = p.lerp(a1, stop, i / steps)
			const x = p.cos(a) * r
			const y = p.sin(a) * r
			p.line(px, py, 0, x, y, 0)
			px = x
			py = y
		}
	}

	const circle = (r: number, s: number): void => {
		p.strokeWeight(s)
		arcLine(r, 0, p.TWO_PI)
	}

	const arc1 = (r: number, a1: number, a2: number, s: number): void => {
		p.strokeWeight(s)
		arcLine(r, a1, a2)
	}

	const arc2 = (r: number, c: number, a: number, s: number): void => {
		p.strokeWeight(s)
		const da = p.TWO_PI / c
		for (let i = 0; i < c; i++) arcLine(r, da * i, da * (i + a))
	}

	const arcDouble = (
		r: number,
		c: number,
		a: number,
		s: number,
		d: number,
	): void => {
		p.strokeWeight(s)
		const da = p.TWO_PI / c
		for (let i = 0; i < c; i++) {
			arcLine(r, da * i, da * (i + a))
			arcLine(r + d, da * i, da * (i + a))
		}
	}

	const arcConect = (r: number, a1: number, a2: number, c: number): void => {
		const da = (a2 - a1) / c
		for (let i = 0; i < c; i++) {
			const x = p.cos(a1 + da * i) * r
			const y = p.sin(a1 + da * i) * r
			if (i > 0) {
				p.line(
					p.cos(a1 + da * (i - 1)) * r,
					p.sin(a1 + da * (i - 1)) * r,
					0,
					x,
					y,
					0,
				)
			}
			p.line(0, 0, 0, x, y, 0)
		}
	}

	const circleLines = (r: number, c: number, l: number): void => {
		const da = p.TWO_PI / c
		for (let i = 0; i < c; i++) {
			const x = p.cos(da * i) * r
			const y = p.sin(da * i) * r
			p.line(x, y, -l, x, y, l)
		}
	}

	const circleLinesAlt = (
		r: number,
		c: number,
		ic: number,
		l: number,
		il: number,
	): void => {
		const cc = c * ic
		const da = p.TWO_PI / cc
		for (let i = 0; i < cc; i++) {
			const ll = i % ic === 0 ? l : il
			const x = p.cos(da * i) * r
			const y = p.sin(da * i) * r
			p.line(x, y, -ll, x, y, ll)
		}
	}

	const lineDot = (r: number, c: number, a: number): void => {
		const d = r / c
		const lar = d * a
		for (let i = 0; i < c; i++) p.line(i * d, 0, 0, i * d + lar, 0, 0)
	}

	const randomMovementAnimation = (mov: number, amp: number): void => {
		p.translate(
			p.noise(p.millis() * 0.003 * mov) * amp - amp / 2,
			p.noise(millis * 0.003 * mov + 40) * amp - amp / 2,
			p.noise(67 + millis * 0.003 * mov) * amp - amp / 2,
		)
	}

	const randomRotationAnimation = (vel: number): void => {
		p.rotateX(p.random(-0.003, 0.003) * millis * p.random(vel))
		p.rotateY(p.random(-0.003, 0.003) * millis * p.random(vel))
		p.rotateZ(p.random(-0.003, 0.003) * millis * p.random(vel))
	}

	const randomRotationRect = (): void => {
		p.random(1) // the original rolled a rare 45-degree mode, then overrode it
		const m = 2
		p.rotateX((p.PI / m) * p.floor(p.random(m * 2)))
		p.rotateY((p.PI / m) * p.floor(p.random(m * 2)))
		p.rotateZ((p.PI / m) * p.floor(p.random(m * 2)))
	}

	const drawLabel = (): void => {
		if (labelSeed !== seed) {
			labelSeed = seed
			label.clear()
			label.noStroke()
			label.fill(255)
			label.textFont(FONT)
			label.textSize(16)
			label.textAlign(p.LEFT, p.BASELINE)
			label.text(`${seed}s`, 0, 18)
		}
		// Processing's text(seed + "s", -140, -140) puts the baseline at y = -140
		p.image(label, -BASE / 2 - 140, -BASE / 2 - 140 - 18)
	}

	p.draw = (): void => {
		if (!post) return
		if (p.frameCount % 120 === 0) seed = p.floor(p.random(9999999))
		millis += p.frameCount / 60
		p.randomSeed(seed)
		p.background(10)

		const unit = p.height / BASE
		p.push()
		p.scale(unit)
		randomMovementAnimation(1, 8)

		p.push()
		p.translate(0, 0, -100)
		randomRotationAnimation(0.5)
		p.stroke(255)
		p.noFill()
		const cc = p.floor(p.random(5, 22))
		for (let i = 0; i < cc; i++) {
			p.push()
			randomRotationRect()
			p.strokeWeight(1)
			const d = BASE * p.random(0.3, 0.45)
			const t = p.floor(p.random(8))
			if (t === 0) circle(d, p.random(1, 4))
			if (t === 1)
				arc1(d, p.random(p.TWO_PI), p.random(p.TWO_PI), p.random(1, 4))
			if (t === 2)
				arcConect(
					d,
					p.random(p.TWO_PI),
					p.random(p.TWO_PI),
					p.floor(p.random(1, 10)),
				)
			if (t === 3) circleLines(d, p.floor(p.random(3, 60)), p.random(8, 20))
			if (t === 4) {
				circleLinesAlt(
					d,
					p.floor(p.random(3, 20)),
					p.floor(p.random(2, 9)),
					p.random(8, 20),
					p.random(2, 10) * p.random(1),
				)
			}
			if (t === 5) arc2(d, p.floor(p.random(2, 10)), p.random(0.1, 0.9), 1)
			if (t === 6) {
				arcDouble(
					d,
					p.floor(p.random(2, 10)),
					p.random(0.1, 0.9),
					0.5,
					p.random(2, 10),
				)
			}
			if (t === 7)
				lineDot(d * 1.5, p.floor(p.random(4, 20)), p.random(0.1, 0.8))
			p.pop()
		}
		p.pop()

		// The ruler, at Processing's (width + 100, height / 2)
		p.push()
		p.translate(BASE / 2 + 100, 0)
		p.strokeWeight(1)
		for (let i = -50; i <= 50; i++) {
			const x = 0
			const y = i * 6
			p.noStroke()
			p.fill(255)
			p.rect(x, y, 4, 4)
			if (i % 2 === 0) p.rect(x - 6, y, 4, 4)
			if (i % 5 === 0) {
				p.stroke(255)
				p.line(x + 14, y + 2, x + 28, y + 2)
			}
		}
		p.pop()

		drawLabel()
		p.pop()

		applyProcessingFilter(p, post, {
			iResolution: [p.width, p.height],
			iGlobalTime: millis,
		})
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(9999999))
		},
		algorithmName: "databall",
	})
}

new p5(sketch)
