import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// The original accumulates point clouds forever; the port stops after this many frames
const TOTAL_FRAMES = 600
const POINTS_PER_CLOUD = 1000
// Time spent drawing original frames per p5 frame, in milliseconds
const FRAME_BUDGET = 50
// PeasyCam distance in the 960 px Processing sketch
const CAMERA_DISTANCE = 400

type Rgb = [number, number, number]

const sketch = (p: p5) => {
	let seed: number
	let rgbColors: Rgb[] = []
	let centers: [number, number, number][] = []
	let frame = 0
	// Processing sketch was 960 px tall
	let unit = 1
	let ctx: CanvasRenderingContext2D

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		const colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width, p.height) / 960
		centers = []
		for (let i = 0; i < 5; i++) {
			centers.push([
				p.random(-400, 400) * unit,
				p.random(-400, 400) * unit,
				p.random(-400, 400) * unit,
			])
		}
		// Processing's default background, never cleared by the original
		p.background(204)
		frame = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Point clouds pile up frame after frame, the random state carries over.
	// The P3D view (PeasyCam at distance 400, default perspective) is projected by hand
	// so the points accumulate on a 2D canvas like in the original.
	p.draw = (): void => {
		if (frame >= TOTAL_FRAMES) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		const start = performance.now()
		while (frame < TOTAL_FRAMES && performance.now() - start < FRAME_BUDGET) {
			drawFrame()
			frame++
		}
	}

	// One frame of the original sketch
	const drawFrame = (): void => {
		const focal = p.height / 2 / Math.tan(Math.PI / 6)
		const eye = CAMERA_DISTANCE * unit
		const near = focal / 10
		const cx = p.width / 2
		const cy = p.height / 2
		const dot = unit
		for (let j = 0; j < centers.length; j++) {
			const [px, py, pz] = centers[j]
			const [r, g, b] = rgbColors[p.floor(p.random(rgbColors.length))]
			ctx.fillStyle = `rgba(${r},${g},${b},${60 / 255})`
			const ss = p.map(j, 0, centers.length, 80, 300) * unit
			ctx.beginPath()
			for (let i = 0; i < POINTS_PER_CLOUD; i++) {
				const x = px + Math.cos(p.random(p.TWO_PI)) * ss
				const y = py + Math.cos(p.random(p.TWO_PI)) * ss
				const z = pz + Math.cos(p.random(p.TWO_PI)) * ss
				const depth = eye - z
				if (depth < near) continue
				const scale = focal / depth
				ctx.rect(cx + x * scale - dot / 2, cy + y * scale - dot / 2, dot, dot)
			}
			ctx.fill()
		}
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cumo",
	})
}

new p5(sketch)
