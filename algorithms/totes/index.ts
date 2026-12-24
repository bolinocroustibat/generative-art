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
const { fbm } = makeFbm({ amp: 0.5, xMul: 2, yMul: 2, ampMul: 0.5 })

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
		field.clear([6, 6, 6])

		const detAng = p.random(0.0015, 0.002)
		const detDes = p.random(0.0015, 0.002) * 0.5
		const detCol = p.random(0.04, 0.08) * 0.5
		const offset = seed * 0.001

		const dis = (
			x: number,
			y: number,
			dAng: number,
			dDes: number,
			maxDes: number,
		): [number, number] => {
			const ang = fbm(offset + x * dAng, offset + y * dAng) * p.PI * 5
			const rad = fbm(offset + x * dDes, offset + y * dDes) * maxDes
			return [x + Math.cos(ang) * rad, y + Math.sin(ang) * rad]
		}

		const w = field.unitsWide
		const h = field.unitsHigh
		const count = p.floor(1000000 * ((w * h) / 960 ** 2))
		const step = 120
		for (let i = 0; i < count; i++) {
			// The last 40% of the points are added on top
			const add = i >= p.floor(count * 0.6)
			let xx = w * p.random(-0.1, 1.1)
			const yy = h * p.random(-0.1, 1.1)
			const mod = Math.abs((xx % step) - step * 0.5)
			const vm = mod / (step * 0.5)
			xx -=
				mod *
				p.lerp(p.random(-1, 1) * p.random(0.9, 1), 1, Math.cos(xx * 0.4) * 4)

			let pos = dis(xx, yy, detAng, detDes, 100)
			pos = dis(pos[0], pos[1], detAng * 200, detDes * 300, 1)
			const alpha = p.random(10, 40) * 3.2
			const color = paletteColor(
				rgb,
				p.noise(pos[0] * 0.01 * detCol, pos[1] * 0.03 * detCol) *
					rgb.length *
					3 +
					vm * 6,
				0.6,
			)
			field.point(pos[0], pos[1], color, Math.min(alpha, 255), add)
		}
		field.present(p)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "totes",
	})
}

new p5(sketch)
