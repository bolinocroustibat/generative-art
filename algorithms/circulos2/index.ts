import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Processing sketch was 640 x 360
const BASE_W = 640
const BASE_H = 360
const CUBES = 40
const FACE = 200
// Faces per atlas row
const ATLAS_COLUMNS = 16

type Cube = { x: number; y: number; z: number; faces: number[] }

// Cube faces as [x, y, z, u, v] corners, in the original order
const FACES: number[][][] = [
	[
		[-1, -1, 1, 0, 0],
		[1, -1, 1, 1, 0],
		[1, 1, 1, 1, 1],
		[-1, 1, 1, 0, 1],
	],
	[
		[1, -1, -1, 0, 0],
		[-1, -1, -1, 1, 0],
		[-1, 1, -1, 1, 1],
		[1, 1, -1, 0, 1],
	],
	[
		[-1, 1, 1, 0, 0],
		[1, 1, 1, 1, 0],
		[1, 1, -1, 1, 1],
		[-1, 1, -1, 0, 1],
	],
	[
		[-1, -1, -1, 0, 0],
		[1, -1, -1, 1, 0],
		[1, -1, 1, 1, 1],
		[-1, -1, 1, 0, 1],
	],
	[
		[1, -1, 1, 0, 0],
		[1, -1, -1, 1, 0],
		[1, 1, -1, 1, 1],
		[1, 1, 1, 0, 1],
	],
	[
		[-1, -1, -1, 0, 0],
		[-1, -1, 1, 1, 0],
		[-1, 1, 1, 1, 1],
		[-1, 1, -1, 0, 1],
	],
]

// Floating cubes whose faces are paper tiles with dots and thick rings, seen from a
// tilted camera. Drag to rotate, as in the original.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let cubes: Cube[] = []
	let atlas: p5.Graphics | null = null
	let rotx = p.PI / 4
	let roty = p.PI / 4
	let unit = 1

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	// One tile of the atlas: a speckled paper square with dots and rings, clipped to the tile
	const paintFace = (g: p5.Graphics, index: number): void => {
		const ox = (index % ATLAS_COLUMNS) * FACE
		const oy = p.floor(index / ATLAS_COLUMNS) * FACE
		const ctx = g.drawingContext as CanvasRenderingContext2D
		ctx.save()
		ctx.beginPath()
		ctx.rect(ox, oy, FACE, FACE)
		ctx.clip()
		g.push()
		g.translate(ox, oy)
		g.noStroke()
		for (let i = 0; i < 22; i++) {
			const tam = p.random(0.5, 2)
			g.fill(rcol())
			g.ellipse(p.random(FACE), p.random(FACE), tam, tam)
		}
		g.noFill()
		for (let i = 0; i < 8; i++) {
			const ang = p.random(p.TWO_PI)
			const dist = p.random(30, 120)
			const tam = p.random(30, 160)
			g.strokeWeight(p.random(3, 8))
			g.stroke(rcol())
			g.ellipse(80 + p.cos(ang) * dist, 80 + p.sin(ang) * dist, tam, tam)
		}
		g.pop()
		ctx.restore()
	}

	const buildAtlas = (): p5.Graphics => {
		const faces = CUBES * 6
		const rows = p.ceil(faces / ATLAS_COLUMNS)
		const g = atlas ?? p.createGraphics(ATLAS_COLUMNS * FACE, rows * FACE)
		g.pixelDensity(1)
		// Speckled paper: #F2F2EB pulled 3% toward a random gray, per pixel
		g.loadPixels()
		const px = g.pixels
		for (let i = 0; i < px.length; i += 4) {
			const gray = p.random(80, 256)
			px[i] = 242 + (gray - 242) * 0.03
			px[i + 1] = 242 + (gray - 242) * 0.03
			px[i + 2] = 235 + (gray - 235) * 0.03
			px[i + 3] = 255
		}
		g.updatePixels()
		for (let i = 0; i < faces; i++) paintFace(g, i)
		return g
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		unit = p.min(p.width / BASE_W, p.height / BASE_H)
		const w = p.width / unit
		const h = p.height / unit
		cubes = []
		for (let i = 0; i < CUBES; i++) {
			const faces = [0, 1, 2, 3, 4, 5].map((f) => i * 6 + f)
			// As in the original, offsets run from the center toward the bottom right
			cubes.push({
				x: p.random(w),
				y: p.random(h),
				z: p.random(1000),
				faces,
			})
		}
		atlas = buildAtlas()
	}

	p.draw = (): void => {
		if (!atlas) return
		p.background(colors[2 % colors.length])
		// Processing's default camera: 60 degree field of view, eye at (height / 2) / tan(30 degrees)
		const eyeZ = p.height / 2 / p.tan(p.PI / 6)
		p.perspective(p.PI / 3, p.width / p.height, eyeZ / 10, eyeZ * 10)
		p.camera(0, 0, eyeZ, 0, 0, 0, 0, 1, 0)
		p.noStroke()
		p.scale(unit)
		p.translate(0, 0, -100)
		p.rotateX(rotx)
		p.rotateY(roty)
		p.textureMode(p.NORMAL)
		p.texture(atlas)
		const rows = p.ceil((CUBES * 6) / ATLAS_COLUMNS)
		// Half a texel inset keeps neighbouring tiles from bleeding in
		const inset = 0.5 / FACE
		p.beginShape(p.QUADS)
		for (const cube of cubes) {
			for (let f = 0; f < 6; f++) {
				const index = cube.faces[f]
				const col = index % ATLAS_COLUMNS
				const row = p.floor(index / ATLAS_COLUMNS)
				for (const [x, y, z, u, v] of FACES[f]) {
					const uu = (col + inset + u * (1 - 2 * inset)) / ATLAS_COLUMNS
					const vv = (row + inset + v * (1 - 2 * inset)) / rows
					p.vertex(cube.x + x * 90, cube.y + y * 90, cube.z + z * 90, uu, vv)
				}
			}
		}
		p.endShape()
	}

	p.mouseDragged = (): void => {
		const rate = 0.01
		rotx += (p.pmouseY - p.mouseY) * rate
		roty += (p.mouseX - p.pmouseX) * rate
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "circulos2",
	})
}

new p5(sketch)
