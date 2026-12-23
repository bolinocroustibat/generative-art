import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Square = { x: number; y: number; z: number }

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

	p.draw = (): void => {}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())

		// Orthographic view of the Processing canvas: origin at the top left, +Y down
		const depth = p.max(p.width, p.height) * 4
		p.camera(0, 0, depth, 0, 0, 0, 0, 1, 0)
		p.ortho(
			-p.width / 2,
			p.width / 2,
			-p.height / 2,
			p.height / 2,
			1,
			depth * 2,
		)
		p.translate(-p.width / 2, -p.height / 2, 0)
		p.stroke(0)
		p.strokeWeight(1)

		// The Processing sketch was a 960 x 960 square: keep a square that covers the canvas
		const size = p.max(p.width, p.height)
		const rects: Square[] = [
			{ x: (p.width - size) * 0.5, y: (p.height - size) * 0.5, z: size },
		]
		const sub = p.floor(p.random(10, 300))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length * p.random(1)))
			const r = rects[ind]
			const sm = r.z * 0.5
			rects.push({ x: r.x, y: r.y, z: sm })
			rects.push({ x: r.x + sm, y: r.y, z: sm })
			rects.push({ x: r.x + sm, y: r.y + sm, z: sm })
			rects.push({ x: r.x, y: r.y + sm, z: sm })
			rects.splice(ind, 1)
		}

		for (const r of rects) {
			const s = p.floor(r.z + 0.5)
			const back = rcol()
			p.fill(back)
			p.rect(r.x, r.y, r.z, r.z)

			let c1 = rcol()
			let guard = 0
			while (c1 === back && guard++ < 100) c1 = rcol()
			let c2 = rcol()
			guard = 0
			while ((c2 === back || c2 === c1) && guard++ < 100) c2 = rcol()

			const cc = p.floor(p.random(3, 20))
			const da = p.TWO_PI / cc
			const ang = p.random(p.TWO_PI)
			const dir = p.floor(p.random(2)) * 2 - 1
			p.push()
			p.translate(r.x + s * 0.5, r.y + s * 0.5)
			const s1 = s * p.random(0.3, 0.45)
			const s2 = s1 * p.random(0.4, 0.8)
			const pwr1 = p.random(0.5, 1.9)
			const pwr2 = p.random(0.5, 1.9)
			// Palette walk of the original (unused in its drawing), kept for the random sequence
			p.random(colors.length)
			p.random(-1, 1)
			p.random(0.5)
			for (let j = 0; j < cc; j++) {
				p.push()
				p.rotate(ang + da * j * dir)
				p.translate(s1 * 0.5, 0, s * 0.5)
				p.rotate(da * p.random(-0.04, 0.04))
				p.rotateX(0.3)
				const ep1 = p.random(0.95, 1.05)
				const ep2 = p.random(0.95, 1.05)
				p.fill(c1)
				petalo(s1, s2, pwr1 * ep1, pwr2 * ep2)
				p.pop()
			}
			p.fill(c2)
			p.translate(0, 0, s)
			const s3 = s * p.random(0.18, 0.3)
			p.ellipse(0, 0, s3, s3)
			p.pop()
		}
	}

	// Superellipse petal of diameters s1 x s2
	const petalo = (s1: number, s2: number, pwr1: number, pwr2: number): void => {
		const r1 = s1 * 0.5
		const r2 = s2 * 0.5
		const cc = p.floor(p.TWO_PI * p.sqrt((r1 * r1 + r2 * r2) / 2))
		if (cc < 3) return
		const da = p.TWO_PI / cc
		p.beginShape()
		for (let i = 0; i < cc; i++) {
			const ang = da * i
			const dx = p.cos(ang)
			const dy = p.sin(ang)
			p.vertex(
				Math.sign(dx) * p.abs(dx) ** pwr1 * r1,
				Math.sign(dy) * p.abs(dy) ** pwr2 * r2,
			)
		}
		p.endShape(p.CLOSE)
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "flofloflo",
	})
}

new p5(sketch)
