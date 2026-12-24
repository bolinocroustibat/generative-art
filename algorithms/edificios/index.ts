import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// edificios (2014): rotated blocks packed with small translucent rectangles, like
// buildings seen from above on three street angles. The original added a block per
// key press; here a block lands every second until a dozen are down.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let angles: number[] = []
	let count = 0
	const maxCount = 12
	// The Processing sketch was 800 x 600
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		unit = p.min(p.width / 800, p.height / 600)
		p.background(204)
		angles = [0, 1, 2].map(() => p.random(p.TWO_PI))
		angles[0] = angles[1] + p.HALF_PI
		count = 0
		p.loop()
		addBuilding()
	}

	const addBuilding = (): void => {
		const w = p.random(100, 300)
		const h = p.random(100, 300)
		const x = p.random(p.width / unit)
		const y = p.random(p.height / unit)
		p.push()
		p.scale(unit)
		p.translate(x, y)
		p.rotate(angles[p.floor(p.random(3))])
		rectangulo(-w / 2, -h / 2, w, h)
		p.pop()
		count++
	}

	const rectangulo = (x: number, y: number, w: number, h: number): void => {
		p.stroke(0, 120)
		p.strokeWeight(1)
		const total = p.floor((w * h) / 10)
		for (let i = 0; i < total; i++) {
			const ww = p.random(10, 40)
			const hh = p.random(10, 40)
			const xx = p.random(w - ww)
			const yy = p.random(h - hh)
			const c = p.color(colors[p.floor(p.random(colors.length))])
			c.setAlpha(80)
			p.fill(c)
			p.rect(x + xx, y + yy, ww, hh)
		}
	}

	p.draw = (): void => {
		if (colors.length === 0) return
		if (p.frameCount % 60 === 0) addBuilding()
		if (count >= maxCount) p.noLoop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		customHandlers: { b: addBuilding },
		algorithmName: "edificios",
	})
}

new p5(sketch)
