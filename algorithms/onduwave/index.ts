import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const VEIL = 0.1

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let scale = 1
	let white: p5.Color

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		white = p.color(255)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		// The original picks the background before seeding
		p.background(getRandomColor(p, colors))

		p.noiseSeed(seed)
		p.randomSeed(seed)
		scale = p.height / 960

		// Processing's default eye, then its wide perspective
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		const fov = p.PI / p.random(1.1, 1.2)
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 100, cameraZ * 100)

		p.push()
		p.translate(0, 0, 500 * scale)
		p.rotateX(p.random(-p.TAU, p.TAU) * 0.002)
		p.rotateY(p.random(-p.TAU, p.TAU) * 0.002)
		p.rotateZ(p.random(-p.TAU, p.TAU) * 0.002)

		const cc = p.floor(p.random(60, 80) * 0.4)
		const size = p.max(p.width, p.height) * 2.2

		const amp = p.random(0.02) * p.random(1)
		const ang = p.random(p.TAU)

		p.noStroke()
		getRandomColor(p, colors) // fill(rcol(), 240), overridden by the vertex colors
		p.random(100) // shader "displace" uniform: its alpha noise saturates, so the shader is dropped
		for (let j = 0; j <= cc; j++) {
			const v = j / cc
			wline(
				p.lerp(-size, size, v),
				-size,
				p.lerp(-size, size, v),
				size,
				amp,
				ang,
				cc,
				j % 2 === 1,
			)
			wline(
				size,
				p.lerp(-size, size, v),
				-size,
				p.lerp(-size, size, v),
				amp,
				ang,
				cc,
				j % 2 === 0,
			)
		}
		p.pop()
	}

	const wline = (
		x1: number,
		y1: number,
		x2: number,
		y2: number,
		_amp: number,
		_ang: number,
		c: number,
		inv: boolean,
	): void => {
		// The original steps 2.2 vertices per pixel and strokes every quad with white at
		// alpha 8, a faint veil. A coarser strip with the veil folded into the fill is
		// cheap enough for WebGL.
		const cc = p.floor(p.max(1, (p.dist(x1, y1, x2, y2) * 0.5) / scale))
		const a = p.atan2(y2 - y1, x2 - x1) + p.HALF_PI

		const des = p.random(1000)
		const det = p.random(0.006, 0.008) / scale

		p.noiseDetail(2)
		p.noStroke()

		const desc = p.random(100)
		const detc = p.random(0.001) / scale

		p.beginShape(p.QUAD_STRIP)
		for (let i = 0; i <= cc; i++) {
			const v = i / cc
			const x = p.lerp(x1, x2, v)
			const y = p.lerp(y1, y2, v)
			const z = p.cos(v * c * p.PI + (inv ? p.PI : 0)) * 12 * scale
			const str =
				p.lerp(1, 20, p.noise(des + x * det, des + y * det) * p.sin(v * p.PI)) *
				scale
			const col = p.noise(desc + x * detc, desc + y * detc) * 10
			p.fill(p.lerpColor(getColor(col), white, VEIL))
			p.vertex(x + p.cos(a) * str, y + p.sin(a) * str, z)
			p.vertex(x + p.cos(a + p.PI) * str, y + p.sin(a + p.PI) * str, z)
		}
		p.endShape()
	}

	const getColor = (value: number): p5.Color => {
		const v = Math.abs(value) % colors.length
		const c1 = p.color(colors[p.floor(v) % colors.length])
		const c2 = p.color(colors[p.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, v % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "onduwave",
	})
}

new p5(sketch)
