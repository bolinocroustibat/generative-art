import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Drawn in a space 960 units tall, scaled to the canvas by the camera
const BASE = 960
// Fixed moment of the flowers' oscillations, in seconds
const TIME = 1

const sketch = (p: p5) => {
	let seed: number

	p.setup = (): void => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.noiseSeed(seed)
		p.randomSeed(seed)
		p.background(240)

		const fov = p.PI / 2.2
		const cameraZ = BASE / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 100, cameraZ * 100)
		p.camera(0, 0, cameraZ, 0, 0, 0, 0, 1, 0)
		// rotations pivot around the center of the view
		p.rotateX(p.random(p.PI))
		p.rotateY(p.PI + p.random(p.PI))
		p.rotateZ(p.random(p.PI))

		for (let k = 0; k < 10; k++) {
			p.push()
			p.translate(0, 0, -300)
			for (let j = -1; j <= 1; j++) {
				for (let i = -1; i <= 1; i++) {
					p.push()
					p.translate(i * 5000, j * 5000, 0)
					flower()
					p.pop()
				}
			}
			p.pop()
		}
	}

	const flower = (): void => {
		const rad =
			180 * (1 + p.cos(p.random(1000) + TIME * p.random(0.2)) * 0.06) * 4
		p.translate(0, 0, -rad * 0.999)

		p.stroke(0, 60)
		p.strokeWeight(1)
		for (let i = 0; i < 6; i++) {
			const a = (p.TWO_PI / 6) * i
			p.line(0, 0, -rad, p.cos(a) * rad * 2, p.sin(a) * rad * 2, -rad)
		}

		const sub = 24
		const osc1 = p.cos(TIME * p.random(2.2) * p.random(1)) * 0.1
		const da =
			p.random(0.1) * p.cos(TIME * p.random(2)) * p.random(3) * p.random(1)
		p.noStroke()
		const osc = p.random(10, 100) * p.random(1) * p.random(1)
		const oscVel = TIME * p.random(3) * p.random(1)
		const oscAmp = p.random(1) * p.random(1) * 0.4

		p.beginShape(p.QUADS)
		for (let j = 0; j < sub; j++) {
			const a1 = p.map(j, 0, sub, 0, p.TWO_PI)
			const a2 = p.map(j + 1, 0, sub, 0, p.TWO_PI)
			for (let i = 0; i < sub; i++) {
				const d1 = p.map(i, 0, sub, -rad, rad)
				const d2 = p.map(i + 1, 0, sub, -rad, rad)
				const v1 = p.map(i, 0, sub, 0, 1) ** (2.2 + osc1)
				const v2 = p.map(i + 1, 0, sub, 0, 1) ** (2.2 + osc1)
				const amp1 =
					p.sin(v1 * p.PI) * 0.4 * (1 - p.sin(v1 * osc + oscVel) * oscAmp)
				const amp2 =
					p.sin(v2 * p.PI) * 0.4 * (1 - p.sin(v2 * osc + oscVel) * oscAmp)
				const dda1 = da * i
				const dda2 = da * (i + 1)
				if (i === sub - 1) p.fill(255, 180, 0)
				else if ((i + j) % 2 === 0) p.fill(0)
				else p.fill(255)
				p.vertex(
					p.cos(a1 + dda1) * rad * amp1,
					p.sin(a1 + dda1) * rad * amp1,
					d1,
				)
				p.vertex(
					p.cos(a1 + dda2) * rad * amp2,
					p.sin(a1 + dda2) * rad * amp2,
					d2,
				)
				p.vertex(
					p.cos(a2 + dda2) * rad * amp2,
					p.sin(a2 + dda2) * rad * amp2,
					d2,
				)
				p.vertex(
					p.cos(a2 + dda1) * rad * amp1,
					p.sin(a2 + dda1) * rad * amp1,
					d1,
				)
			}
		}
		p.endShape()

		const ss = p.random(30, 50) * 1.4
		const cc = p.floor(p.random(3, 8))
		const lar = rad * p.random(0.8, 1.0)
		const step = p.TWO_PI / 6
		for (let i = 0; i < cc; i++) {
			const dx = p.noise(2323, i * TIME * p.random(0.1)) * ss - ss * 0.5
			const dy = p.noise(i * TIME * p.random(0.1), 2323) * ss - ss * 0.5
			const dz = p.noise(i * TIME * p.random(0.1), 233) * ss - ss * 0.5
			const x1 = p.cos(step * i + p.random(-0.5, 0.5)) * lar * 0.05 + dx
			const y1 = p.sin(step * i + p.random(-0.5, 0.5)) * lar * 0.05 + dy
			const z1 = rad * p.random(1.18, 1.24) + dz
			p.stroke(0)
			p.strokeWeight(1)
			p.line(0, 0, rad, x1, y1, z1)
			p.stroke(250, 80, 180)
			p.strokeWeight(p.random(2, 8) * 1.6)
			p.point(x1, y1, z1)
		}
		p.strokeWeight(1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "flowwers2019",
	})
}

new p5(sketch)
