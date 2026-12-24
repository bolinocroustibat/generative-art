import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Rows of quads whose edges are bent by random power curves, each row a palette gradient
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let palette: p5.Color[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		palette = colors.map((c) => p.color(c))
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)

		const div = p.floor(p.random(4, p.random(4, 64)))
		const sh = p.height / (div - 1)

		let y1: number[] = []
		let y2: number[] = []
		for (let j = 0; j <= div; j++) {
			y1.push(sh * j)
			y2.push(sh * j)
		}
		y1 = defs(y1, 0, p.height, 4, p.random(1, 6))
		y2 = defs(y2, 0, p.height, 4, p.random(1, 6))

		p.noStroke()
		for (let j = 0; j < div; j++) {
			const sub = p.floor(p.random(4, p.random(4, 256)))
			const ic = p.random(100)
			const dc = p.random(colors.length) * p.random(1) * p.random(1)

			const sw = p.width / (sub - 1)
			let x1: number[] = []
			let x2: number[] = []
			for (let k = 0; k <= sub; k++) {
				x1.push(sw * k)
				x2.push(sw * k)
			}
			x1 = defs(x1, 0, p.width, 2, 2)
			x2 = defs(x2, 0, p.width, 2, 2)

			for (let i = 0; i < sub; i++) {
				const xx1 = x1[i]
				const xx2 = x1[i + 1]
				const xx3 = x2[i + 1]
				const xx4 = x2[i]
				const yy1 = p.map(xx1, 0, p.width, y1[j], y2[j])
				const yy2 = p.map(xx2, 0, p.width, y1[j], y2[j])
				const yy3 = p.map(xx3, 0, p.width, y1[j + 1], y2[j + 1])
				const yy4 = p.map(xx4, 0, p.width, y1[j + 1], y2[j + 1])
				p.fill(getColor(ic + dc * i))
				p.beginShape()
				p.vertex(xx1, yy1)
				p.vertex(xx2, yy2)
				p.vertex(xx3, yy3)
				p.vertex(xx4, yy4)
				p.endShape(p.CLOSE)
			}
		}
	}

	// Bends the values cc times around a random pivot with a random power
	const defs = (
		values: number[],
		min: number,
		max: number,
		cc: number,
		maxpwr: number,
	): number[] => {
		for (let j = 0; j < cc; j++) {
			const cy = p.random(0.01, 0.99)
			const d1 = cy
			let pwr = p.random(1 / maxpwr, 1)
			if (p.random(1) < 0.5) pwr = p.map(pwr, 1 / maxpwr, 1, maxpwr, 1)
			for (let i = 0; i < values.length; i++) {
				let v = p.constrain(p.map(values[i], min, max, 0, 1), 0, 1)
				if (v < cy) {
					v = p.map(v, 0, d1, 0, 1)
					v = v ** pwr
					v = p.map(v, 0, 1, 0, d1)
				} else {
					v = p.map(v, 1, d1, 0, 1)
					v = v ** pwr
					v = p.map(v, 0, 1, 1, d1)
				}
				values[i] = p.map(v, 0, 1, min, max)
			}
		}
		return values
	}

	const getColor = (value: number): p5.Color => {
		const n = palette.length
		const v = p.abs(value) % n
		const c1 = palette[p.floor(v % n)]
		const c2 = palette[p.floor((v + 1) % n)]
		return p.lerpColor(c1, c2, v % 1)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "grill",
	})
}

new p5(sketch)
