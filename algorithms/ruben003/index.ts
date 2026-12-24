import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	createRubenPoints,
	drawRubenGrid,
	type RubenPoint,
	rubenColor,
	rubenColorTexture,
	rubenSizeTexture,
} from "../../helpers/ruben.ts"

// Drawn in a 960 x 1280 space, fitted to the canvas
const W = 960
const H = 1280
// Largest spacing between two dots, used as the cell of the lookup grid
const CELL = 17

type Dot = { x: number; y: number; z: number }

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	// 1: construction grid, 2: color texture, 3: size texture, 4: dotted triangles
	let view = 4
	let debugTextures = false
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

	// Random point inside a triangle, biased toward p1; z keeps r1 * r2
	const inTriangle = (p1: RubenPoint, p2: RubenPoint, p3: RubenPoint): Dot => {
		const r1 = p.random(0, 1) * p.random(1)
		const r2 = p.random(0, 1)
		const s = Math.sqrt(r1)
		return {
			x: (1 - s) * p1.x + s * (1 - r2) * p2.x + s * r2 * p3.x,
			y: (1 - s) * p1.y + s * (1 - r2) * p2.y + s * r2 * p3.y,
			z: r1 * r2,
		}
	}

	// Triangles between anchors filled with packed dots colored by noise
	const dottedTriangles = (points: RubenPoint[]): void => {
		p.noStroke()
		p.background(0)
		const anchor = (): RubenPoint =>
			points[Math.floor(p.random(points.length * p.random(1)))]
		for (let i = 0; i < 30; i++) {
			const p1 = anchor()
			let p2 = anchor()
			while (p1 === p2) p2 = anchor()
			let p3 = anchor()
			while (p3 === p1 || p3 === p2) p3 = anchor()
			const detCol = p.random(0.01) * p.random(1) * 0.6
			const detSiz = p.random(0.1) * p.random(1)

			const l1 = p.dist(p1.x, p1.y, p2.x, p2.y)
			const l2 = p.dist(p2.x, p2.y, p3.x, p3.y)
			const l3 = p.dist(p3.x, p3.y, p1.x, p1.y)
			const area =
				Math.sqrt(
					(l1 + l2 + l3) * (-l1 + l2 + l3) * (l1 - l2 + l3) * (l1 + l2 - l3),
				) / 4

			const grid = new Map<string, Dot[]>()
			for (let k = 0; k < area * 0.05; k++) {
				const d = inTriangle(p1, p2, p3)
				d.z = 0.1 + p.noise(d.x * detSiz, d.y * detSiz) ** 1.2 * 4
				const gx = Math.floor(d.x / CELL)
				const gy = Math.floor(d.y / CELL)
				let add = true
				for (let ox = -1; ox <= 1 && add; ox++) {
					for (let oy = -1; oy <= 1 && add; oy++) {
						const cell = grid.get(`${gx + ox},${gy + oy}`)
						if (!cell) continue
						for (const o of cell) {
							if (Math.hypot(d.x - o.x, d.y - o.y) < (d.z + o.z) * 2) {
								add = false
								break
							}
						}
					}
				}
				if (add) {
					const noi = p.noise(d.x * detCol, d.y * detCol) * colors.length
					const c = rubenColor(p, colors, noi * 2, 0.2)
					c.setAlpha(p.random(250))
					p.fill(c)
					p.ellipse(d.x, d.y, d.z * 5, d.z * 5)
					const key = `${gx},${gy}`
					const cell = grid.get(key)
					if (cell) cell.push(d)
					else grid.set(key, [d])
				}
			}
		}
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		const points = createRubenPoints(W, H)
		renderCol?.remove()
		renderSize?.remove()
		renderCol = rubenColorTexture(p, colors, points, W, H, true)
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
			// Dots sampled from the color texture, then covered by the dotted triangles
			for (let i = 0; i < 8000; i++) {
				p.random(W / 2)
				p.random(H / 2)
				p.random(20)
			}
			dottedTriangles(points)
		}
		if (debugTextures) {
			const bb = 5
			p.image(renderCol, bb, bb, W * 0.1, H * 0.1)
			p.image(renderSize, bb, bb * 2 + H * 0.1, W * 0.1, H * 0.1)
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
		algorithmName: "ruben003",
	})
}

new p5(sketch)
