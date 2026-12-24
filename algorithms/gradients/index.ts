import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	// Fisher-Yates shuffle driven by p.random, as in the original
	const shuffleArray = <T>(array: T[]): void => {
		for (let i = array.length; i > 1; i--) {
			const j = p.floor(p.random(i))
			const tmp = array[j]
			array[j] = array[i - 1]
			array[i - 1] = tmp
		}
	}

	// Horizontal bands, each a stepped gradient walking through a reshuffled palette
	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)
		const palette = colors.slice()
		const getColor = (value: number): p5.Color => {
			const n = palette.length
			const v = p.abs(value) % n
			const c1 = p.color(palette[p.floor(v) % n])
			const c2 = p.color(palette[p.floor(v + 1) % n])
			return p.lerpColor(c1, c2, v % 1)
		}

		const ch = p.floor(p.random(3, 10))
		const sh = p.height / ch
		p.noStroke()
		for (let j = 0; j < ch; j++) {
			const cw = p.floor(p.random(30, 100))
			const sw = p.width / cw
			const ic = p.random(palette.length)
			const dc = p.random(palette.length) * p.random(1) * p.random(1)
			shuffleArray(palette)
			for (let i = 0; i < cw; i++) {
				p.fill(getColor(ic + dc * i))
				// A hair wider than the cell, so antialiasing leaves no seams
				p.rect(i * sw, j * sh, sw + 0.5, sh + 0.5)
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "gradients",
	})
}

new p5(sketch)
