import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Tile = { x: number; y: number; z: number }

const WHITE: Rgb = [255, 255, 255]

// p5 2 graphics buffers do not expose camera() or perspective(); their WebGL renderer does
type CameraRenderer = {
	camera: (...args: number[]) => void
	perspective: (...args: number[]) => void
}

const getCameraRenderer = (g: p5.Graphics): CameraRenderer | null => {
	const renderer: unknown = Reflect.get(g, "_renderer")
	if (
		typeof renderer === "object" &&
		renderer !== null &&
		"camera" in renderer &&
		typeof renderer.camera === "function" &&
		"perspective" in renderer &&
		typeof renderer.perspective === "function"
	) {
		const { camera, perspective } = renderer
		return {
			camera: (...args: number[]): void => {
				camera.apply(renderer, args)
			},
			perspective: (...args: number[]): void => {
				perspective.apply(renderer, args)
			},
		}
	}
	return null
}

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []
	// WebGL layers reused for the 3D cards, from small to large
	let layers: p5.Graphics[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.smooth()
		p.pixelDensity(2)
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const getLayers = (side: number): p5.Graphics[] => {
		const sizes = [48, 144, p.max(144, p.ceil(side * 0.8))]
		const current = layers.map((g) => g.width)
		if (current.join() !== sizes.join()) {
			for (const g of layers) g.remove()
			layers = sizes.map((s) => {
				const g = p.createGraphics(s, s, p.WEBGL)
				g.pixelDensity(2)
				return g
			})
		}
		return layers
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.background(0)

		// The Processing sketch was one 3250 px square: tile whole squares of the
		// short side that fit inside the canvas, centered with margins
		const side = p.min(p.width, p.height)
		const cols = p.max(1, p.floor(p.width / side))
		const rows = p.max(1, p.floor(p.height / side))
		const ox = (p.width - cols * side) / 2
		const oy = (p.height - rows * side) / 2
		const graphics = getLayers(side)

		const rects: Tile[] = []
		for (let j = 0; j < rows; j++) {
			for (let i = 0; i < cols; i++) {
				rects.push({ x: ox + i * side, y: oy + j * side, z: side })
			}
		}

		// Split random squares into 3 x 3
		const sub = p.floor(p.random(100))
		for (let i = 0; i < sub; i++) {
			const ind = p.floor(p.random(rects.length))
			const r = rects[ind]
			const ss = r.z / 3
			if (ss <= side / (91 * 3)) continue
			for (let yy = 0; yy < 3; yy++) {
				for (let xx = 0; xx < 3; xx++) {
					rects.push({ x: r.x + xx * ss, y: r.y + yy * ss, z: ss })
				}
			}
			rects.splice(ind, 1)
		}

		p.noStroke()
		p.rectMode(p.CENTER)
		p.imageMode(p.CENTER)
		for (const r of rects) {
			const cx = r.x + r.z * 0.5
			const cy = r.y + r.z * 0.5
			const ss = r.z

			const back = mix(rcol(), WHITE, 0.9)
			p.fill(back[0], back[1], back[2])
			p.rect(cx, cy, r.z - 1, r.z - 1, 1)

			// 3D card seen through a random perspective
			const gs = ss * 0.8
			const g =
				graphics.find((l) => l.width >= gs) ?? graphics[graphics.length - 1]
			const k = g.width / gs
			const fov = p.PI / p.random(1.4, 3.6)
			const cameraZ = side / 2 / p.tan(fov / 2)
			g.push()
			// Processing camera: eye at (h / 2) / tan(30 deg) from the center
			const cam = getCameraRenderer(g)
			cam?.camera(0, 0, g.height / 2 / p.tan(p.PI / 6), 0, 0, 0, 0, 1, 0)
			cam?.perspective(fov, 1, (cameraZ / 100) * k, cameraZ * 100 * k)
			const bg = mix(rcol(), WHITE, p.random(1))
			g.background(bg[0], bg[1], bg[2])
			g.translate(ss * 0.1 * k, ss * 0.1 * k)
			g.rotateX(p.random(p.PI))
			g.rotateY(p.random(p.PI))
			g.rotateZ(p.random(p.PI))
			g.rectMode(p.CENTER)
			g.noStroke()
			const c1 = rcol()
			g.fill(c1[0], c1[1], c1[2])
			g.rect(0, 0, ss * k, ss * k)
			const s = ss * p.random(0.6) * k
			const c2 = rcol()
			g.stroke(c2[0], c2[1], c2[2])
			g.strokeWeight(p.max(1, (k * side) / 3250))
			const c3 = rcol()
			g.fill(c3[0], c3[1], c3[2])
			g.translate(0, 0, 1)
			g.ellipse(0, 0, s, s)
			g.line(-s * 0.2, 0, s * 0.2, 0)
			g.line(0, -s * 0.2, 0, s * 0.2)
			g.pop()

			p.image(g, cx, cy, gs, gs)

			// Pinwheel marks at the center
			p.noStroke()
			for (const f of [0.1, 0.06]) {
				const sss = ss * f
				p.fill(0, 30)
				p.arc(cx, cy, sss, sss, 0, p.HALF_PI)
				p.arc(cx, cy, sss, sss, p.PI, p.PI * 1.5)
				p.fill(255, 30)
				p.arc(cx, cy, sss, sss, p.HALF_PI, p.PI)
				p.arc(cx, cy, sss, sss, p.PI * 1.5, p.TAU)
			}
		}
	}

	const mix = (a: Rgb, b: Rgb, t: number): Rgb => [
		a[0] + (b[0] - a[0]) * t,
		a[1] + (b[1] - a[1]) * t,
		a[2] + (b[2] - a[2]) * t,
	]

	const rcol = (): Rgb => rgbColors[p.floor(p.random(rgbColors.length))]

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "notdata",
	})
}

new p5(sketch)
