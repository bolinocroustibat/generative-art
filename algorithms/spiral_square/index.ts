import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The original is P3D but only draws flat rounded squares with the default camera:
// a 2D canvas gives the same picture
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

	const rcol = (): p5.Color => {
		return p.color(colors[p.floor(p.random(colors.length))])
	}

	const getColor = (value: number): p5.Color => {
		const v = value % colors.length
		const c1 = p.color(colors[p.floor(v % colors.length)])
		const c2 = p.color(colors[p.floor((v + 1) % colors.length)])
		return p.lerpColor(c1, c2, v % 1)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		// The original is 960 x 960: the spiral starts from a square of the short side
		const unit = p.min(p.width, p.height) / 960
		const size = 960 * unit

		p.background(rcol())
		p.noStroke()
		p.fill(rcol())
		const cc = p.floor(960 * p.random(0.1, 1) * p.random(1) + 1)
		const ic = p.random(colors.length)
		const dc = p.random(colors.length * 2) * p.random(1) * p.random(1)
		const rt = p.random(-0.02, 0.02)
		const ang = p.random(p.TWO_PI)
		const da = p.random(-0.1, 0.1)
		const dd = p.random(1) * unit
		p.rectMode(p.CENTER)
		let xx = p.width / 2
		let yy = p.height / 2
		for (let j = 0; j < cc; j++) {
			const ss = p.map(j, 0, cc, size, 0)
			const smo = p.map(j, 0, cc, 0, 0.5) * size
			p.fill(getColor(ic + dc * j))
			p.push()
			p.translate(xx, yy)
			p.rotate(rt * j)
			p.rect(0, 0, ss, ss, smo)
			p.pop()
			xx += p.cos(ang + da * j) * dd
			yy += p.sin(ang + da * j) * dd
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "spiral_square",
	})
}

new p5(sketch)
