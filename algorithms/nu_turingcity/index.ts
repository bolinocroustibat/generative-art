import p5 from "p5"
import { BoxBatch, drawBoxes, type Rgba } from "../../helpers/boxRenderer.ts"
import { GRAY_SCOTT_PRESETS, GrayScott } from "../../helpers/grayScott.ts"
import {
	getCanvasDimensions,
	getColorPalette,
	setupKeyboardControls,
} from "../../helpers/index.ts"
import {
	gradientColor,
	paletteToRgb,
	type Rgb,
} from "../../helpers/paletteGradient.ts"

// A city grown by reaction-diffusion. A small Gray-Scott grid runs a few thousand steps from
// one preset; each cell then becomes a column of boxes as tall as its concentration of V,
// seen from above at an angle. Columns are stacked in floors of two alternating colors
// under a roof, all chosen by district, and cells where V is low stay flat ground.

const sketch = (p: p5) => {
	let seed: number
	let colors: string[] = []

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)
		colors = await getColorPalette()
		seed = p.floor(p.random(999999))
		generate()
	}

	const luminance = (c: Rgb): number => c[0] * 0.3 + c[1] * 0.59 + c[2] * 0.11
	const rgba = (c: Rgb): Rgba => [c[0] / 255, c[1] / 255, c[2] / 255, 1]

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		// Drawn in a space 960 units high
		const unit = p.height / 960
		const width = p.width / unit
		const height = 960

		// Reaction-diffusion on a wrapping grid, one preset everywhere so the seam is invisible
		// Square, so that it covers the screen however it is turned
		const gw = p.floor(p.random(90, 130))
		const gh = gw
		const sim = new GrayScott(gw, gh)
		// Spots, worms, fingerprints and holes: patterns with clear blocks and streets
		const preset = GRAY_SCOTT_PRESETS[p.random([0, 2, 3, 4])]
		sim.feed.fill(preset.f)
		sim.kill.fill(preset.k)
		const seeds = p.floor(((gw * gh) / 120) * p.random(0.5, 1))
		for (let s = 0; s < seeds; s++) {
			const cx = p.floor(p.random(gw))
			const cy = p.floor(p.random(gh))
			const r = p.random(1.5, 3.5)
			for (let y = Math.floor(cy - r); y <= cy + r; y++) {
				for (let x = Math.floor(cx - r); x <= cx + r; x++) {
					if ((x - cx) ** 2 + (y - cy) ** 2 > r * r) continue
					const k = ((y + gh) % gh) * gw + ((x + gw) % gw)
					sim.u[k] = 0.5
					sim.v[k] = 0.25 + p.random(0.05)
				}
			}
		}
		const steps = p.floor(p.random(3500, 5000))
		for (let i = 0; i < steps; i++) sim.step()

		const sorted = paletteToRgb(p, colors).sort(
			(a, b) => luminance(a) - luminance(b),
		)
		const ground = sorted[0]
		const floors = p.shuffle(sorted.slice(1))
		if (floors.length === 0) floors.push([255, 255, 255])
		p.background(ground[0], ground[1], ground[2])

		const tilt = p.random(0.95, 1.15)
		const batch = new BoxBatch({
			width,
			height,
			translateZ: -1000,
			rotateX: -tilt,
			rotateY: 0,
			ambient: 0.42,
			diffuse: 0.75,
			lightDirection: [0.5, 0.8, -1],
		})
		// The screen seen on the tilted ground is stretched by 1 / cos(tilt) in depth; the grid
		// spans its diagonal, so it covers the screen however it is turned
		const size = (Math.hypot(width, height / Math.cos(tilt)) * 1.05) / gw
		const turn = p.random(p.TWO_PI)
		const ct = Math.cos(turn)
		const st = Math.sin(turn)
		const floorHeight = size * p.random(0.6, 1)
		const maxFloors = p.floor(p.random(6, 16))
		const groundColor = rgba(gradientColor([ground, floors[0]], 0.15, 1))
		// Blocks where V passes half its maximum
		let maxV = 0
		for (let k = 0; k < sim.v.length; k++) maxV = Math.max(maxV, sim.v[k])
		const threshold = maxV * 0.5
		// Taller blocks where a slow noise is high
		const det = p.random(0.02, 0.05)
		for (let j = 0; j < gh; j++) {
			for (let i = 0; i < gw; i++) {
				const v = sim.v[j * gw + i]
				const lx = (i - gw / 2 + 0.5) * size
				const ly = (j - gh / 2 + 0.5) * size
				const x = lx * ct - ly * st
				const y = lx * st + ly * ct
				if (v < threshold) {
					batch.fill(x, y, 0, size * 0.96, size * 0.96, 1, groundColor)
					continue
				}
				const t = p.constrain((v - threshold) / (maxV - threshold), 0.15, 1)
				const tall = 0.4 + 1.2 * p.noise(i * det, j * det)
				const level = Math.max(1, Math.round(t * tall * maxFloors))
				// Floors of two alternating colors under a roof colored by district
				const district = Math.floor(
					p.noise(100 + i * det * 0.6, 100 + j * det * 0.6) * floors.length * 2,
				)
				for (let f = 0; f < level; f++) {
					const top = f === level - 1
					const c = top
						? floors[district % floors.length]
						: floors[(district + 1 + (f % 2)) % floors.length]
					batch.fill(
						x,
						y,
						floorHeight * (f + 0.5),
						size * 0.9,
						size * 0.9,
						floorHeight * (top ? 1 : 0.92),
						rgba(c),
					)
				}
			}
		}
		drawBoxes(p, batch)
	}

	p.keyPressed = setupKeyboardControls(p, {
		generateFn: () => {
			seed = p.floor(p.random(999999))
			generate()
		},
		algorithmName: "nu_turingcity",
	})
}

new p5(sketch)
