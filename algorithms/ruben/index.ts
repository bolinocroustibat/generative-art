import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	createRubenPoints,
	drawRubenGrid,
	rubenColor,
	rubenColorTexture,
	rubenSizeTexture,
} from "../../helpers/ruben.ts"

// Drawn in a 1280 x 960 space, fitted to the canvas
const W = 1280
const H = 960

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	// 1: construction grid, 2: color texture, 3: size texture, 4: dots
	let view = 1
	let debugTextures = true
	let renderCol: p5.Graphics | null = null
	let renderSize: p5.Graphics | null = null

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
		p.noiseSeed(seed)
		const points = createRubenPoints(W, H)
		renderCol?.remove()
		renderSize?.remove()
		renderCol = rubenColorTexture(p, colors, points, W, H, false)
		renderSize = rubenSizeTexture(p, points, W, H)

		p.background(0)
		p.push()
		const s = p.min(p.width / W, p.height / H)
		p.translate((p.width - W * s) / 2, (p.height - H * s) / 2)
		p.scale(s)
		if (view === 1) {
			p.blendMode(p.ADD)
			drawRubenGrid(p, points, W, H)
			p.blendMode(p.BLEND)
		}
		if (view === 2) p.image(renderCol, 0, 0, W, H)
		if (view === 3) p.image(renderSize, 0, 0, W, H)
		if (view === 4) {
			p.image(renderCol, 0, 0, W * 0.2, H * 0.2)
			p.image(renderSize, 0, H * 0.2, W * 0.2, H * 0.2)
			p.noStroke()
			for (let i = 0; i < 8000; i++) {
				const xx = p.random(W)
				const yy = p.random(H)
				const col = rubenColor(p, colors, p.random(colors.length), 0.2)
				const ss = p.random(20)
				p.fill(col)
				p.ellipse(xx, yy, ss, ss)
			}
		}
		if (debugTextures) {
			const bb = 5
			p.image(renderCol, bb, bb, W * 0.2, H * 0.2)
			p.image(renderSize, bb, bb * 2 + H * 0.2, W * 0.2, H * 0.2)
		}
		p.pop()
	}

	const setView = (v: number) => (): void => {
		view = v
		generate()
	}

	// 1-4 switch views, d toggles the texture previews
	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		customHandlers: {
			"1": setView(1),
			"2": setView(2),
			"3": setView(3),
			"4": setView(4),
			d: () => {
				debugTextures = !debugTextures
				generate()
			},
		},
		algorithmName: "ruben",
	})
}

new p5(sketch)
