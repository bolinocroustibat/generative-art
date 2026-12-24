import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	makeFbm,
	PointField,
	paletteColor,
	type Rgb,
	toRgb,
} from "../../helpers/tetan.ts"

// Drawn in a space where the short side of the canvas is 960 units
const { fbm } = makeFbm({ amp: 0.48, xMul: 2, yMul: 1.1, ampMul: 0.52 })

const sketch = (p: p5) => {
	let seed: number
	let rgb: Rgb[] = []
	let field: PointField

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		rgb = (await getColorPalette()).map((hex) => toRgb(p, hex))
		field = new PointField(p)
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		field.clear([0, 0, 0])

		const detAng = p.random(0.0015, 0.002)
		const desAng = p.random(10000)
		const detDes = p.random(0.0015, 0.002)
		const desDes = p.random(10000)
		const detCol = p.random(0.04, 0.08)

		const w = field.unitsWide
		const h = field.unitsHigh
		const radius = 960 * 0.45
		const count = p.floor(
			p.PI * 0.5 * radius * radius * 5 * ((w * h) / 960 ** 2),
		)
		for (let i = 0; i < count; i++) {
			let xx = w * p.random(-0.1, 1.1)
			let yy = h * p.random(-0.1, 1.1)
			const mod = Math.abs((xx % 80) - 40)
			xx -=
				mod *
				p.lerp(p.random(-1, 1) * p.random(0.9, 1), 1, Math.cos(xx * 0.1) * 4)

			const ang = fbm(desAng + xx * detAng, desAng + yy * detAng) * p.PI * 5
			const des = fbm(desDes + xx * detDes, desDes + yy * detDes) * 140
			xx += Math.cos(ang) * des
			yy += Math.sin(ang) * des

			const color = paletteColor(
				rgb,
				p.noise(xx * 0.01 * detCol, yy * 0.04 * detCol) * rgb.length,
				0.7,
			)
			field.point(xx, yy, color, p.random(20, 40) * 2, true)
		}
		field.present(p)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "totin",
	})
}

new p5(sketch)
