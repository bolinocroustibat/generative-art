import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// rotaciones (2014): an image, then a small disc cut from its center and pasted
// again and again under a chain of translations and random rotations.
// The original loaded a forest photo from a dead URL; the port uses the image the
// sketch builds just before (crearLineas): tilted stripes in shades of one hue.
// The Processing sketch was 600 x 800 and built its colors in code
const BASE_W = 600
const BASE_H = 800

const sketch = (p: p5) => {
	let seed: number
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		seed = p.floor(p.random(999999))
		generate()
	}

	const luz = (col: p5.Color, c: number): p5.Color =>
		p.color(p.red(col) + c, p.green(col) + c, p.blue(col) + c)

	// Shift the hue by a fraction of a turn
	const desplazar = (ori: p5.Color, d: number): p5.Color => {
		p.push()
		p.colorMode(p.HSB, 256, 256, 256)
		const aux = p.color(
			(p.hue(ori) + 256 * d) % 256,
			p.saturation(ori),
			p.brightness(ori),
		)
		p.pop()
		return aux
	}

	const crearLineas = (col: p5.Color, unit: number): p5.Graphics => {
		const gra = p.createGraphics(p.width, p.height)
		gra.pixelDensity(p.pixelDensity())
		const paleta: p5.Color[] = []
		for (let i = 0; i < 8; i++) {
			paleta.push(desplazar(col, 1 / p.floor(p.random(2, 6))))
		}
		gra.scale(unit)
		const w = p.width / unit
		const h = p.height / unit
		gra.translate(w / 2, h / 2)
		gra.rotate(p.random(p.TWO_PI))
		const diag = p.dist(0, 0, w, h)
		let des = -diag / 2
		gra.noStroke()
		while (des < diag / 2) {
			gra.fill(luz(paleta[p.floor(p.random(paleta.length))], p.random(-20, 20)))
			const tt = p.random(2, 60)
			gra.rect(-diag / 2, des, diag, tt + 1)
			des += tt
		}
		return gra
	}

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const col = p.color(p.random(255), p.random(255), p.random(255))
		const img = crearLineas(col, unit)
		p.image(img, 0, 0, p.width, p.height)
		const cant = p.floor(p.random(10, 30))
		const x = p.width / 2
		const y = p.height / 2
		// The transforms pile up, as in the original (no push / pop)
		p.push()
		for (let i = 0; i < cant; i++) {
			const ang = p.random(p.TWO_PI)
			const dim = p.floor(p.random(16, 20)) * unit
			p.translate(x, y)
			p.rotate(ang)
			// img.mask(): only a disc of the image around its center remains
			ctx.save()
			ctx.beginPath()
			ctx.arc(0, 0, dim / 2, 0, p.TWO_PI)
			ctx.clip()
			p.image(img, -x, -y, p.width, p.height)
			ctx.restore()
		}
		p.pop()
		img.remove()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "rotaciones",
	})
}

new p5(sketch)
