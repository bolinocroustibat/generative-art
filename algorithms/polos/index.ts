import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"

// A grid of nested disks warped by a noise field, drawn in a 960 x 960 space
// scaled to the canvas.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let desAng = 0
	let detAng = 0
	let desDes = 0
	let detDes = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const desform = (x: number, y: number): [number, number] => {
		const ang =
			simplexNoise(desAng + x * detAng, desAng + y * detAng) * p.TWO_PI * 8
		const des = simplexNoise(desDes + x * detDes, desDes + y * detDes) * 80
		return [x + p.cos(ang) * des, y + p.sin(ang) * des]
	}

	const circle = (x: number, y: number, s: number): void => {
		const r = s * 0.5
		const cc = p.floor(p.max(8, r * p.PI))
		const da = p.TWO_PI / cc
		p.beginShape()
		for (let i = 0; i < cc; i++) {
			const [vx, vy] = desform(x + p.cos(da * i) * r, y + p.sin(da * i) * r)
			p.vertex(vx, vy)
		}
		p.endShape(p.CLOSE)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)

		desAng = p.random(1000)
		detAng = p.random(0.0008)
		desDes = p.random(1000)
		detDes = p.random(0.006, 0.001) * 0.5

		p.background("#EBE2D5")
		p.noStroke()
		p.push()
		p.scale(p.width / 960, p.height / 960)
		const cc = p.floor(p.random(60, 120) * p.random(0.2))
		const ss = 960 / cc
		for (let j = 1; j < cc; j++) {
			for (let i = 1; i < cc; i++) {
				for (const f of [2, 1, 0.5, 0.25]) {
					p.fill(rcol())
					if (p.random(1) < 0.3) circle(ss * i, ss * j, ss * f)
				}
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "polos",
	})
}

new p5(sketch)
