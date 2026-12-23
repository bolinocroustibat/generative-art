import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getInterpolatedColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let towers: p5.Geometry[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.noiseSeed(seed)
		p.randomSeed(seed)
		for (const tower of towers) p.freeGeometry(tower)
		towers = []

		p.background(250)
		// Processing's default perspective camera
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		p.perspective(p.PI / 3, p.width / p.height, eyeZ / 10, eyeZ * 10)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)

		// The Processing sketch was 960 x 960
		const unit = p.height / 960
		p.push()
		p.translate(0, p.height * 0.1, -500 * unit)
		p.rotateX(p.random(p.PI * 1.4, p.PI * 1.7))
		p.noStroke()
		for (let i = 0; i < 3; i++) {
			const xx = p.width * p.random(-0.5, 0.5)
			const yy = p.height * p.random(-0.5, 0.5)
			p.push()
			p.translate(xx, 0, yy)
			const tower = buildTower(unit)
			towers.push(tower)
			p.model(tower)
			p.pop()
		}
		p.pop()
	}

	const buildTower = (unit: number): p5.Geometry => {
		const ss = 960 * unit * p.random(0.38, 0.42) * p.random(1, 3) * 2
		const hh = ss * p.random(1, p.random(2, 6))
		const sub = p.floor(p.random(8, p.random(8, 700)))
		const div = p.floor(p.random(4, 80)) * 4
		const da = p.TWO_PI / div

		const pwr = p.random(0.8, p.random(1, 20))
		const d1 = p.random(40) * p.random(1) * p.random(1)
		const d2 = p.random(20) * p.random(1) * p.random(1)

		const geometry = new p5.Geometry(1, 1)
		const vertices = geometry.vertices
		const vertexColors: number[] = []
		const faces: number[][] = []

		// Noise-driven radius exponent of each angle, as in the original
		const exponents: number[] = []
		for (let i = 0; i <= div; i++) {
			const a = da * i
			exponents.push(0.5 + p.noise(p.cos(a) * d2, p.sin(a) * d2) * pwr)
		}

		for (let j = 1; j <= sub; j++) {
			const h1 = p.map(j - 1, 0, sub, -hh, 0)
			const h2 = p.map(j, 0, sub, -hh, 0)
			const t1 = p.map(j, 0, sub, 0, 1)
			const t0 = p.map(j - 1, 0, sub, 0, 1)
			for (let i = 0; i < div; i++) {
				const a1 = da * i
				const a2 = da * (i + 1)
				const p1 = exponents[i]
				const p2 = exponents[i + 1]
				const s1 = t1 ** p1 * ss
				const s2 = t0 ** p1 * ss
				const s3 = t0 ** p2 * ss
				const s4 = t1 ** p2 * ss

				const col =
					p.map(j, 1, sub, 0, 1) **
						(0.5 + p.noise(p.cos(a1) * d1, p.sin(a2) * d1, j * d1)) *
					4
				const c = getInterpolatedColor(p, colors, colors.length * col)
				const r = p.red(c) / 255
				const g = p.green(c) / 255
				const b = p.blue(c) / 255

				const base = vertices.length
				vertices.push(
					p.createVector(p.cos(a1) * s1, h2, p.sin(a1) * s1),
					p.createVector(p.cos(a1) * s2, h1, p.sin(a1) * s2),
					p.createVector(p.cos(a2) * s3, h1, p.sin(a2) * s3),
					p.createVector(p.cos(a2) * s4, h2, p.sin(a2) * s4),
				)
				for (let k = 0; k < 4; k++) vertexColors.push(r, g, b, 1)
				faces.push([base, base + 1, base + 2], [base, base + 2, base + 3])
			}
		}
		// vertexColors is missing from the p5 typings
		Object.assign(geometry, { vertexColors })
		geometry.faces = faces
		return geometry
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "mtn",
	})
}

new p5(sketch)
