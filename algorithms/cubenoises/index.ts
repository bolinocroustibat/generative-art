import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	getRandomColor,
	setupKeyboardControls,
} from "../../helpers/index.ts"

type Rgb = [number, number, number]
type Square = { x: number; y: number; s: number }

// The original fills each cube with 2 * side^3 random points colored by 3D noise: the cube
// looks solid, its visible faces show the noise colors. Here the six faces are drawn as fine
// grids colored with the same noise at each vertex.
const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let rgbColors: Rgb[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		rgbColors = colors.map((hex): Rgb => {
			const c = p.color(hex)
			return [p.red(c), p.green(c), p.blue(c)]
		})
		seed = p.floor(p.random(999999))
		generate()
	}

	const getColor = (v: number): Rgb => {
		const n = rgbColors.length
		const value = Math.abs(v) % n
		const a = rgbColors[Math.floor(value) % n]
		const b = rgbColors[Math.floor(value + 1) % n]
		const t = value % 1
		return [
			a[0] + (b[0] - a[0]) * t,
			a[1] + (b[1] - a[1]) * t,
			a[2] + (b[2] - a[2]) * t,
		]
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(getRandomColor(p, colors))

		// The original square canvas becomes a square covering the canvas, centered
		const root = p.max(p.width, p.height)
		const squares: Square[] = [
			{ x: (p.width - root) / 2, y: (p.height - root) / 2, s: root },
		]

		const sub = p.floor(p.random(200))
		for (let j = 0; j < sub; j++) {
			const ind = p.floor(p.random(squares.length))
			const r = squares[ind]
			const ms = r.s * 0.5
			squares.push({ x: r.x, y: r.y, s: ms })
			squares.push({ x: r.x + ms, y: r.y, s: ms })
			squares.push({ x: r.x + ms, y: r.y + ms, s: ms })
			squares.push({ x: r.x, y: r.y + ms, s: ms })
			squares.splice(ind, 1)
		}

		p.noStroke()
		// Noise frequencies were tuned for a 960 px canvas
		const scale = 960 / root
		for (const r of squares) {
			cube(r.x + r.s * 0.5, r.y + r.s * 0.5, r.s * p.random(0.4, 0.5), scale)
		}
	}

	const cube = (xx: number, yy: number, ss: number, scale: number): void => {
		p.push()
		// WEBGL puts the origin at the center of the canvas
		p.translate(xx - p.width / 2, yy - p.height / 2)
		p.rotateX(p.random(p.TAU))
		p.rotateY(p.random(p.TAU))
		p.rotateZ(p.random(p.TAU))

		p.random(0.01) // det, for the holes where the noise is above 0.8 (not drawn)
		p.random(100000) // des
		const detc = p.random(0.01) * scale
		const desc = p.random(10000)
		const size = ss * 0.5
		getRandomColor(p, colors) // stroke(rcol(), 80), overridden in the original

		const res = p.constrain(p.ceil(ss / 4), 2, 128)
		const colorAt = (x: number, y: number, z: number): Rgb =>
			getColor(
				p.noise(desc + x * detc, desc + y * detc, desc + z * detc) *
					colors.length *
					2,
			)

		p.beginShape(p.TRIANGLES)
		for (let axis = 0; axis < 3; axis++) {
			const u = (axis + 1) % 3
			const v = (axis + 2) % 3
			for (const side of [-size, size]) {
				// Grid of positions and colors for this face
				const grid: { position: number[]; color: Rgb }[][] = []
				for (let j = 0; j <= res; j++) {
					const row: { position: number[]; color: Rgb }[] = []
					for (let i = 0; i <= res; i++) {
						const position = [0, 0, 0]
						position[axis] = side
						position[u] = -size + (2 * size * i) / res
						position[v] = -size + (2 * size * j) / res
						row.push({
							position,
							color: colorAt(position[0], position[1], position[2]),
						})
					}
					grid.push(row)
				}
				const put = (j: number, i: number): void => {
					const { position, color } = grid[j][i]
					p.fill(color[0], color[1], color[2])
					p.vertex(position[0], position[1], position[2])
				}
				for (let j = 0; j < res; j++) {
					for (let i = 0; i < res; i++) {
						put(j, i)
						put(j, i + 1)
						put(j + 1, i + 1)
						put(j, i)
						put(j + 1, i + 1)
						put(j + 1, i)
					}
				}
			}
		}
		p.endShape()
		p.pop()
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "cubenoises",
	})
}

new p5(sketch)
