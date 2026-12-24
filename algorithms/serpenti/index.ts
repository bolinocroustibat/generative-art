import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// A hundred wandering trails of large translucent discs whose color slides along the palette.
// Drawn in a 960 x 960 space scaled to the canvas.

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

	const getColor = (v: number): p5.Color => {
		v = Math.abs(v) % colors.length
		const c1 = p.color(colors[Math.floor(v) % colors.length])
		const c2 = p.color(colors[Math.floor(v + 1) % colors.length])
		return p.lerpColor(c1, c2, (v % 1) ** 10.8)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const scale = p.min(p.width, p.height) / 960
		const spaceW = p.width / scale
		const spaceH = p.height / scale

		p.background(255)
		p.push()
		p.scale(scale)
		p.noStroke()
		for (let k = 0; k < 100; k++) {
			let ic = p.random(colors.length)
			const v1 = p.random(2) * p.random(1)
			const v2 = p.random(2) * p.random(1)
			const o1 = p.random(1)
			const o2 = p.random(1)
			let xx = spaceW * p.random(1)
			let yy = spaceH * p.random(1)
			let a = p.random(p.TWO_PI)
			for (let i = 0; i < 1000; i++) {
				const vc1 = p.map(Math.cos(i * o1), -1, 1, v1, v2)
				const vc2 = p.map(Math.cos(i * o2), -1, 1, v1, v2)
				const vel = (vc1 + vc2) * 0.01
				ic += vel
				const col = getColor(ic)
				col.setAlpha(20)
				p.fill(col)
				p.ellipse(xx, yy, 80, 80)
				a += vel * 4
				xx += Math.cos(a)
				yy += Math.sin(a)
			}
		}
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "serpenti",
	})
}

new p5(sketch)
