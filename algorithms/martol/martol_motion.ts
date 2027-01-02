import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	loopPhase,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// Moving version of martol: the same wavy grids of translucent tiles added on black, whose waves
// travel along each ribbon, one wavelength per loop, each ribbon in a direction of its own. At
// time 0 it is the still's picture; it loops.
//
// Each ribbon is one stored model, laid flat; the vertex shader lifts every vertex onto the moving
// wave. Drawn in a 960 x 960 space, scaled to the canvas.

type ColoredGeometry = p5.Geometry & { vertexColors: number[] }

const hasVertexColors = (geometry: p5.Geometry): geometry is ColoredGeometry =>
	"vertexColors" in geometry && Array.isArray(geometry.vertexColors)

type Ribbon = {
	x: number
	y: number
	vo: number
	amp: number
	geometry: p5.Geometry
	// Motion only: the way the wave travels, 1 or -1
	direction: number
}

const RIBBONS = 160
const ROWS = 20
const COLUMNS = 30

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []
	let ribbons: Ribbon[] = []
	let rotation: [number, number, number] = [0, 0, 0]
	let wave: p5.Shader | null = null

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(1)
		p.frameRate(30)
		colors = await getColorPalette()
		wave = p.baseColorShader().modify({
			uniforms: { "float vo": 0, "float amp": 0, "float shift": 0 },
			"Vertex getObjectInputs": `(Vertex inputs) {
				inputs.position.z = cos(inputs.position.x * vo + shift) * amp;
				return inputs;
			}`,
		})
		seed = p.floor(p.random(999999))
		build()
	}

	const rcol = (): string => colors[p.floor(p.random(colors.length))]

	const build = (): void => {
		for (const ribbon of ribbons) p.freeGeometry(ribbon.geometry)
		ribbons = []
		p.randomSeed(seed)
		p.noiseSeed(seed)

		const k = p.min(p.width, p.height) / 960
		const W = p.width / k
		const H = p.height / k
		rotation = [p.random(-0.2, 0.2), p.random(-0.2, 0.2), p.random(-0.4, 0.4)]

		for (let n = 0; n < RIBBONS; n++) {
			const ww = 20 / 2 ** p.floor(p.random(1, 7))
			const hh = 30 / 2 ** p.floor(p.random(1, 7))
			const x = p.random(W)
			const y = p.random(H)
			const main = rcol()
			const vo = p.random(0.04)
			const amp = p.random(30, 50) * 0.6
			const geometry = new p5.Geometry(1, 1)
			if (!hasVertexColors(geometry)) continue
			for (let j = 0; j < ROWS; j++) {
				const alp = p.random(200, 240) * 0.6
				let col = p.random(1) < 0.5 ? main : rcol()
				if (p.random(1) < 0.5) col = rcol()
				const c = p.color(col)
				const rgba = [
					p.red(c) / 255,
					p.green(c) / 255,
					p.blue(c) / 255,
					alp / 255,
				]
				const y0 = j * hh
				const y1 = y0 + hh
				// Each row has its own vertices, for its own colour: a top and a bottom edge
				const start = geometry.vertices.length
				for (let i = 0; i <= COLUMNS; i++) {
					const vx = i * ww
					const z = Math.cos(vx * vo) * amp
					geometry.vertices.push(p.createVector(vx, y0, z))
					geometry.vertices.push(p.createVector(vx, y1, z))
					geometry.vertexColors.push(...rgba, ...rgba)
				}
				for (let i = 0; i < COLUMNS; i++) {
					const a = start + i * 2
					// Every tile is laid twice, so it adds up twice as bright
					for (let t = 0; t < 2; t++) {
						geometry.faces.push([a, a + 2, a + 3])
						geometry.faces.push([a, a + 3, a + 1])
					}
				}
			}
			ribbons.push({ x, y, vo, amp, geometry, direction: 1 })
		}

		// Motion only, after every draw of the still
		for (const ribbon of ribbons) {
			ribbon.direction = p.random(1) < 0.5 ? -1 : 1
		}
	}

	p.draw = (): void => {
		if (!wave || ribbons.length === 0) return
		const loop = loopPhase(p)

		p.blendMode(p.BLEND)
		p.background(0)
		p.blendMode(p.ADD)

		const k = p.min(p.width, p.height) / 960
		const fov = p.PI / 8
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.perspective(fov, p.width / p.height, cameraZ / 10, cameraZ * 10)
		p.camera(0, 0, cameraZ, 0, 0, 0, 0, 1, 0)

		p.push()
		p.translate(-p.width / 2, -p.height / 2)
		p.scale(k)
		p.rotateX(rotation[0])
		p.rotateY(rotation[1])
		p.rotateZ(rotation[2])
		p.noStroke()
		p.shader(wave)
		for (const ribbon of ribbons) {
			p.push()
			p.translate(ribbon.x, ribbon.y)
			wave.setUniform("vo", ribbon.vo)
			wave.setUniform("amp", ribbon.amp)
			wave.setUniform("shift", ribbon.direction * loop)
			p.model(ribbon.geometry)
			p.pop()
		}
		p.resetShader()
		p.pop()
		p.blendMode(p.BLEND)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			build()
		},
		algorithmName: "martol_motion",
	})
}

new p5(sketch)
