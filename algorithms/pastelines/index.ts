import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// pastelines (2014): a jittered grid of pastel quads under two hundred small dots
// with soft shadows
// The Processing sketch was 600 x 800
const BASE_W = 600
const BASE_H = 800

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

	const rcol = (): p5.Color => getRandomColor(p, colors)

	const generate = (): void => {
		p.randomSeed(seed)
		const unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const w = p.width / unit
		const h = p.height / unit
		p.push()
		p.scale(unit)
		p.background(rcol())
		const tam = p.random(10, 160)
		const cw = p.floor(w / tam) + 2
		const ch = p.floor(h / tam) + 2
		cuadricula(
			-(w % tam) / 2,
			-(h % tam) / 2,
			cw * tam,
			ch * tam,
			tam,
			p.random(tam / 8, tam / 2),
		)
		const tt = 20
		const count = p.round((200 * w * h) / (BASE_W * BASE_H))
		for (let i = 0; i < count; i++) {
			const x = p.random(w)
			const y = p.random(h)
			p.stroke(0, 2)
			p.noFill()
			for (let j = 1; j <= 4; j++) {
				p.strokeWeight(j)
				p.circle(x, y, tt)
			}
			p.noStroke()
			p.fill(rcol())
			p.circle(x, y, tt)
		}
		p.pop()
	}

	// The original computes an offset grid origin and then ignores it
	const cuadricula = (
		_x: number,
		_y: number,
		w: number,
		h: number,
		tam: number,
		noi: number,
	): void => {
		const cw = p.floor(w / tam)
		const ch = p.floor(h / tam)
		const puntos: [number, number][][] = []
		p.noStroke()
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				const ang = p.random(p.TWO_PI)
				const des = p.random(-noi, noi)
				puntos[i] ??= []
				puntos[i][j] = [i * tam + p.cos(ang) * des, j * tam + p.sin(ang) * des]
				p.fill(rcol())
				if (i > 0 && j > 0) {
					p.quad(
						puntos[i - 1][j - 1][0],
						puntos[i - 1][j - 1][1],
						puntos[i][j - 1][0],
						puntos[i][j - 1][1],
						puntos[i][j][0],
						puntos[i][j][1],
						puntos[i - 1][j][0],
						puntos[i - 1][j][1],
					)
				}
			}
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "pastelines",
	})
}

new p5(sketch)
