import p5 from "p5"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
	simplexNoise,
} from "../../helpers/index.ts"
import {
	drawBirds,
	drawTree,
	fadeBand,
	fadeFan,
	PointPacker,
} from "../../helpers/montaScape.ts"
import {
	mixRgb,
	paletteRgb,
	type Rgb,
	toRgb,
} from "../../helpers/rgbPalette.ts"
import noiseFragment from "./noiseShadow.frag?raw"
import noiseVertex from "./noiseShadow.vert?raw"

// Drawn in a 960 x 960 space, scaled to cover the canvas
const SIZE = 960
const MOUNTAINS = 20
const SKY: Rgb = [0xb4, 0xcb, 0xfd]
const NIGHT: Rgb = [0x12, 0x0f, 0x1f]
const BLACK: Rgb = [0, 0, 0]
const TREES = ["#2B2400", "#684D07", "#820318", "#0F1B36"]
const BARK: Rgb = [0xcf, 0xda, 0xdc]

const sketch = (p: p5) => {
	let seed: number
	let grass: Rgb[] = []
	let trees: Rgb[] = []
	let ctx: CanvasRenderingContext2D
	let fog: p5.Graphics
	let fogShader: p5.Shader
	let mountain = MOUNTAINS
	let detH = 0
	let detCol = 0
	let detSiz = 0
	let detZon = 0
	let hpx = 0
	let hpy = 0

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.P2D)
		p.pixelDensity(2)
		ctx = p.drawingContext as CanvasRenderingContext2D
		grass = toRgb(p, await getColorPalette())
		trees = toRgb(p, TREES)
		fog = p.createGraphics(p.width, p.height, p.WEBGL)
		fog.pixelDensity(1)
		fogShader = fog.createShader(noiseVertex, noiseFragment)
		seed = p.floor(p.random(999999))
		generate()
	}

	const unit = (): number => Math.max(p.width, p.height) / SIZE

	const place = (): void => {
		const u = unit()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.scale(p.pixelDensity(), p.pixelDensity())
		ctx.translate((p.width - SIZE * u) / 2, (p.height - SIZE * u) / 2)
		ctx.scale(u, u)
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.resetMatrix()
		p.background(SKY[0], SKY[1], SKY[2])
		detH = p.random(0.0012, 0.002) * 0.8
		detCol = p.random(0.001, 0.004) * 0.7
		detSiz = p.random(0.01)
		detZon = p.random(0.004, 0.008) * 0.7
		hpx = p.random(-0.2, 1.2) * SIZE
		hpy = p.random(-0.5, -0.2) * SIZE
		mountain = 0
		ctx.canvas.dataset.done = "false"
		p.loop()
	}

	// Grainy light rising from the bottom, added on top
	const bottomFog = (alpha: number, displace: number): void => {
		const u = unit()
		const top = (p.height - SIZE * u) / 2
		fog.clear()
		fog.shader(fogShader)
		fogShader.setUniform("displace", displace)
		fog.noStroke()
		fog.beginShape(p.QUADS)
		fog.fill(SKY[0], SKY[1], SKY[2], 0)
		fog.vertex(-fog.width / 2, top - fog.height / 2)
		fog.vertex(fog.width / 2, top - fog.height / 2)
		fog.fill(SKY[0], SKY[1], SKY[2], alpha)
		fog.vertex(fog.width / 2, top + SIZE * u - fog.height / 2)
		fog.vertex(-fog.width / 2, top + SIZE * u - fog.height / 2)
		fog.endShape()
		ctx.save()
		ctx.setTransform(1, 0, 0, 1, 0, 0)
		ctx.globalCompositeOperation = "lighter"
		ctx.drawImage(
			fog.elt as HTMLCanvasElement,
			0,
			0,
			ctx.canvas.width,
			ctx.canvas.height,
		)
		ctx.restore()
	}

	// One layer per frame, from the far ridge to the near one
	const layer = (i: number): void => {
		const amp = SIZE * 0.9
		const av = (i / MOUNTAINS) ** 4
		const v = ((i + 1) / MOUNTAINS) ** 4
		const y = v * amp
		const hh = (v - av) * amp * 5

		fadeBand(ctx, SIZE, 0, amp, mixRgb(SKY, NIGHT, v), 24, 0)

		// Ridge silhouette, with tree spots packed along its slope
		const grassCol = paletteRgb(grass, 2 + i * 0.2, 1.2)
		const ridge = mixRgb(grassCol, BLACK, p.random(0.4, 1))
		const packer = new PointPacker(0.4)
		const ridgeY: number[] = []
		for (let j = 0; j <= SIZE; j++) {
			let noi =
				simplexNoise(j * detH * p.lerp(2, 0.8, av), y * detH, seed * 0.001) *
					0.5 +
				0.5
			noi **= 1.4
			const yy = y - hh * noi
			ridgeY.push(yy)
			for (let l = 0; l < 8; l++) {
				const nx = j
				const vv = p.random(p.random(0.8, 1.4))
				const ny = p.lerp(yy, y, vv)
				let ns =
					hh *
					0.7 *
					p.lerp(0.3, 1, v) *
					p.lerp(0.003, 0.1, p.noise(nx * detSiz, ny * detSiz))
				ns *= p.lerp(0.5, 1, vv)
				ns *= p.random(1, 2)
				ns *=
					(1 -
						p.constrain(
							p.noise(nx * detZon, ny * detZon, i * 200 * detZon) * 16 - 10,
							0,
							1,
						)) **
					8
				if (ns <= 0) continue
				packer.tryAdd(nx, ny, ns)
			}
		}
		ctx.fillStyle = `rgb(${ridge[0]},${ridge[1]},${ridge[2]})`
		ctx.beginPath()
		ctx.moveTo(0, SIZE)
		for (let j = 0; j < ridgeY.length; j++) ctx.lineTo(j, ridgeY[j])
		ctx.lineTo(SIZE, SIZE)
		ctx.fill()

		const style = {
			crown: (val: number): [Rgb, number] => {
				const c = mixRgb(
					NIGHT,
					paletteRgb(trees, val, 1.2),
					p.random(0.05, 0.25),
				)
				return [mixRgb(c, BLACK, p.random(0.8, 0.9)), 255]
			},
			speck: (val: number, va: number): [Rgb, number] => {
				const c = paletteRgb(trees, val + p.random(2) * p.random(1) + va, 1.2)
				return [c, p.random(255)]
			},
			spread: 0.9,
			light: (): Rgb => BARK,
		}
		for (const t of packer.sorted()) {
			const noi = p.noise(t.x * detCol * 0.6, t.y * detCol)
			const col = i + noi * trees.length * 3
			const s = t.s * p.random(1, 2)
			drawTree(p, ctx, t.x, t.y, s * p.random(0.8, 1.2), s, col, style)
		}

		// Beam of light from above the canvas
		ctx.globalCompositeOperation = "lighter"
		const dd = SIZE * p.random(0.4, 1.8)
		const beam = p.random(100, 200) * 0.2
		const a1 = p.random(p.PI)
		const a2 = a1 + p.PI * p.random(0.04, 0.12)
		fadeFan(
			ctx,
			hpx,
			hpy,
			hpx + Math.cos(a1) * dd,
			hpy + Math.sin(a1) * dd,
			hpx + Math.cos(a2) * dd,
			hpy + Math.sin(a2) * dd,
			SKY,
			beam,
		)
		ctx.globalCompositeOperation = "source-over"

		drawBirds(p, ctx, SIZE)

		const displace = p.random(100)
		bottomFog(p.random(80, 120) * (1 - v * 0.5), displace)
	}

	p.draw = (): void => {
		if (mountain >= MOUNTAINS) {
			if (p.isLooping()) {
				p.noLoop()
				ctx.canvas.dataset.done = "true"
			}
			return
		}
		ctx.save()
		place()
		layer(mountain)
		ctx.restore()
		mountain++
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "monta",
	})
}

new p5(sketch)
