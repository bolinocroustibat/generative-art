import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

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

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background("#010101")
		p.push()
		// Processing P3D draws this flat at z = 0 with a top-left origin
		p.translate(-p.width / 2, -p.height / 2)

		p.stroke(0, 50)
		const cc = p.floor(p.random(20, 40))
		const ss = p.width / cc
		const rows = p.ceil(p.height / ss)
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cc; i++) {
				const x = i * ss
				const y = j * ss
				p.fill(p.random(1) < 0.2 ? rcol() : p.color("#E6E7E9"))
				p.rect(x, y, ss, ss)
				p.fill(rcol())
				p.rect(x + ss * 0.45, y + ss * 0.45, ss * 0.1, ss * 0.1)
			}
		}

		for (let i = 0; i < cc; i++) {
			let xx = p.random(p.width)
			let yy = p.random(p.height)
			const s = ss * p.floor(p.random(1, 5))
			xx -= xx % (s * 0.5)
			yy -= yy % (s * 0.5)
			p.fill(rcol())
			p.ellipse(xx, yy, s, s)
		}

		// The original's rectangle split never runs: only the full canvas rect is drawn
		const col = rcol()
		p.stroke(col)
		p.fill(p.red(col), p.green(col), p.blue(col), 70)
		p.rect(0, 0, p.width, p.height)

		for (let k = 0; k < 10; k++) {
			let xx = p.random(p.width)
			let yy = p.random(p.height)
			xx -= xx % ss
			yy -= yy % ss
			const ww = p.floor(p.random(1, 8)) * ss
			const hh = p.floor(p.random(1, 8)) * ss
			const ccc = p.floor(p.random(3, 28))
			for (let i = 0; i <= ccc; i++) {
				const nx = p.map(i, 0, ccc, xx, xx + ww)
				p.line(nx, yy, nx, yy + hh)
			}
			for (let j = 0; j <= ccc; j++) {
				const ny = p.map(j, 0, ccc, yy, yy + hh)
				p.line(xx, ny, xx + ww, ny)
			}
		}
		p.pop()
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "kidmito",
	})
}

new p5(sketch)
