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
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		// The original picks colors and the grid before seeding, so every render differs
		const c1 = rcol()
		const c2 = differentColor([c1])
		const c3 = differentColor([c1, c2])
		p.background(c1)

		const size = p.max(p.width, p.height)
		const cc = p.floor(p.random(5, 20))
		const des = size / cc
		const ia = p.random(10000)
		const da = (p.random(0.001) * p.random(0.2, 1) * 960) / size
		const is = p.random(10000)
		const ds = (p.random(0.01) * p.random(0.2, 1) * 960) / size
		const id = p.random(des)
		const md = p.random(0.3)

		const drawGrid = (shadow: boolean): void => {
			p.randomSeed(seed)
			for (let j = -1; j <= cc + 1; j++) {
				for (let i = -1; i <= cc + 1; i++) {
					const xx = id + (i + p.random(-md, md)) * des
					const yy = id + (j + p.random(-md, md)) * des
					const dis = p.noise(is + xx * ds, is + yy * ds) * des
					const ang = p.noise(ia + xx * da, ia + yy * da) * p.TWO_PI * 2
					p.push()
					p.translate(xx, yy)
					p.rotate(ang)
					if (!shadow) p.strokeWeight(dis * 0.03)
					p.rect(0, 0, dis, dis * 0.14)
					p.pop()
				}
			}
		}

		p.rectMode(p.CENTER)
		p.noStroke()
		p.fill(0, 20)
		const offset = (5 * size) / 960
		p.push()
		p.translate(-offset, -offset)
		drawGrid(true)
		p.pop()

		p.stroke(c2)
		p.fill(c3)
		drawGrid(false)
	}

	const rcol = (): p5.Color => getRandomColor(p, colors)

	// Pick a color unlike the others; gives up after a while on small palettes
	const differentColor = (others: p5.Color[]): p5.Color => {
		let col = rcol()
		let tries = 0
		while (
			others.some((other) => other.toString() === col.toString()) &&
			tries < 100
		) {
			col = rcol()
			tries++
		}
		return col
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "tennis",
	})
}

new p5(sketch)
