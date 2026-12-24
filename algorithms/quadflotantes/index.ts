import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 768 x 768
const BASE_W = 768
const BASE_H = 768

// quadFlotantes (2014): squares snapped to halving grids, from 256 down to 1 unit,
// each lifted by a soft shadow.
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

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const w = p.width / unit
		const h = p.height / unit

		p.push()
		p.scale(unit)
		p.background(rcol())
		p.noStroke()
		const maxx = 8
		let tt = 2 ** maxx
		for (let j = 1; j <= maxx + 1; j++) {
			// The original's count was for a 768 x 768 canvas: keep the density
			const count = Math.trunc(40000 / tt) * ((w * h) / (BASE_W * BASE_H))
			for (let i = 0; i < count; i++) {
				const x = p.floor(p.random(Math.trunc(w / tt))) * tt
				const y = p.floor(p.random(Math.trunc(h / tt))) * tt
				p.noFill()
				p.stroke(0, 8)
				for (let s = 3; s >= 1; s--) {
					p.strokeWeight(s)
					p.rect(x, y, tt, tt)
				}
				p.noStroke()
				p.fill(rcol())
				p.rect(x, y, tt, tt)
			}
			tt /= 2
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "quadflotantes",
	})
}

new p5(sketch)
