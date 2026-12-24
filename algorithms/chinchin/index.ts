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
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): p5.Color => p.color(colors[p.floor(p.random(colors.length))])

	const withAlpha = (c: p5.Color, a: number): p5.Color =>
		p.color(p.red(c), p.green(c), p.blue(c), a)

	// Quad whose first two corners take one color and last two another
	const quad = (pts: number[], c1: p5.Color, c2: p5.Color): void => {
		p.fill(c1)
		p.vertex(pts[0], pts[1])
		p.vertex(pts[2], pts[3])
		p.fill(c2)
		p.vertex(pts[4], pts[5])
		p.vertex(pts[6], pts[7])
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(rcol())
		p.push()
		// Top-left origin
		p.translate(-p.width / 2, -p.height / 2)
		const W = p.width
		const H = p.height
		const ss = W / 32
		const shade = p.color(0, 40)
		const clear = p.color(0, 0)
		for (let k = 0; k < 128 * 6; k++) {
			let x = W * p.random(1)
			let y = H * p.random(1)
			const s = p.floor(p.random(1, p.random(5, 10)))
			x -= x % ss
			y -= y % ss
			const z = ss * s
			p.noStroke()
			p.beginShape(p.QUADS)
			const inv = p.random(1) < 0.5 ? -1 : 1
			const alp = p.random(20, p.random(40, 140))
			const col = rcol()
			const c0 = withAlpha(col, 0)
			const ca = withAlpha(col, alp)
			const dd = ss * 3 * inv
			if (p.random(1) < 0.5) {
				quad(
					[x - dd, y + z - dd, x + z - dd, y + z - dd, x + z, y + z, x, y + z],
					c0,
					ca,
				)
				quad(
					[x + z - dd, y - dd, x + z - dd, y + z - dd, x + z, y + z, x + z, y],
					c0,
					ca,
				)
			} else {
				quad([x - dd, y + dd, x + z - dd, y + dd, x + z, y, x, y], c0, ca)
				quad(
					[x + z - dd, y + dd, x + z - dd, y + z + dd, x + z, y + z, x + z, y],
					c0,
					ca,
				)
			}
			quad(
				[x, y + z, x + z, y + z, x + z, y + z * 1.4, x, y + z * 1.4],
				shade,
				clear,
			)
			quad([x, y, x + z, y, x + z, y - z * 0.4, x, y - z * 0.4], shade, clear)
			quad(
				[x + z, y, x + z, y + z, x + z * 1.4, y + z, x + z * 1.4, y],
				shade,
				clear,
			)
			quad([x, y, x, y + z, x - z * 0.4, y + z, x - z * 0.4, y], shade, clear)
			p.endShape()

			p.fill(rcol())
			p.rect(x, y, z, z)
			if (p.random(1) < 0.25) {
				p.fill(rcol())
				p.rect(x + z * 0.25, y + z * 0.25, z * 0.5, z * 0.5)
			}
			if (p.random(1) < 0.125) {
				p.stroke(rcol())
				p.noFill()
				p.strokeWeight(z * 0.03)
				p.rect(x + z * 0.25, y + z * 0.25, z * 2.5, z * 2.5)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "chinchin",
	})
}

new p5(sketch)
