import p5 from "p5"
import {
	getCanvasDimensions,
	setupKeyboardControls,
} from "../../helpers/index.ts"

// A tilted relief of white columns, each topped with a black tile, seen in
// perspective under a frontal light.
const sketch = (p: p5) => {
	let seed: number

	p.setup = async (): Promise<void> => {
		const dimensions = getCanvasDimensions(p)
		p.createCanvas(dimensions.width, dimensions.height, p.WEBGL)
		p.pixelDensity(2)

		seed = p.floor(p.random(999999))
		generate()
	}

	const generate = (): void => {
		p.randomSeed(seed)
		p.noiseSeed(seed)
		p.background(255)

		const cw = 240
		const ch = 120
		const values: number[][] = Array.from({ length: cw }, () =>
			new Array(ch).fill(0),
		)
		for (let k = 0; k < 100; k++) {
			const ww = p.floor(p.random(12, 40))
			const hh = p.floor(p.random(12, 40))
			const xx = p.floor(p.random(0, cw - ww - 1))
			const yy = p.floor(p.random(0, ch - hh - 1))
			const val = p.floor(p.random(50))
			for (let j = 0; j < hh; j++) {
				for (let i = 0; i < ww; i++) values[xx + i][yy + j] = val
			}
		}

		const ww = p.width * (2 / cw)
		const hh = p.height * (2 / ch)
		const bb = p.min(ww, hh) * 0.1
		const fov = p.PI / p.random(2, 3)
		const cameraZ = p.height / 2 / p.tan(fov / 2)
		p.camera(0, 0, cameraZ, 0, 0, 0, 0, 1, 0)
		p.perspective(fov, p.width / p.height, cameraZ / 10, cameraZ * 10)

		const maxRot = 0.5
		const rx = p.random(-maxRot, maxRot)
		const ry = p.random(-maxRot, maxRot)
		const rz = p.random(-maxRot, maxRot)
		p.push()
		p.rotateX(rx)
		p.rotateY(ry)
		p.rotateZ(rz)

		// Frontal light: ambient half plus half times the facing of each face toward the viewer.
		const facing = (nx: number, ny: number, nz: number): number => {
			// Depth component of the normal after the X then Y rotations (Z keeps it).
			const z = ny * p.sin(rx) + nz * p.cos(rx)
			const depth = -nx * p.sin(ry) + z * p.cos(ry)
			return 255 * (0.5 + 0.5 * p.abs(depth))
		}
		const sideX = facing(1, 0, 0)
		const sideY = facing(0, 1, 0)
		const top = facing(0, 0, 1)
		const lift = ww * 0.01

		p.noStroke()
		p.beginShape(p.TRIANGLES)
		const quad = (pts: number[][], shade: number): void => {
			p.fill(shade)
			for (const idx of [0, 1, 2, 0, 2, 3])
				p.vertex(pts[idx][0], pts[idx][1], pts[idx][2])
		}
		for (let j = 0; j < ch; j++) {
			for (let i = 0; i < cw; i++) {
				const x1 = (i - cw * 0.5) * ww
				const x2 = (i + 1 - cw * 0.5) * ww
				const y1 = (j - ch * 0.5) * hh
				const y2 = (j + 1 - ch * 0.5) * hh
				const z = values[i][j] * ww
				if (i < cw - 1 && j < ch - 1) {
					const zx = values[i + 1][j] * ww
					const zy = values[i][j + 1] * ww
					if (zx !== z)
						quad(
							[
								[x2, y1, z],
								[x2, y2, z],
								[x2, y2, zx],
								[x2, y1, zx],
							],
							sideX,
						)
					if (zy !== z)
						quad(
							[
								[x1, y2, z],
								[x2, y2, z],
								[x2, y2, zy],
								[x1, y2, zy],
							],
							sideY,
						)
				}
				quad(
					[
						[x1, y1, z],
						[x2, y1, z],
						[x2, y2, z],
						[x1, y2, z],
					],
					top,
				)
				const t = z + lift
				quad(
					[
						[x1 + bb, y1 + bb * 2, t],
						[x2 - bb, y1 + bb * 2, t],
						[x2 - bb, y2 - bb * 2, t],
						[x1 + bb, y2 - bb * 2, t],
					],
					0,
				)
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
		algorithmName: "depa",
	})
}

new p5(sketch)
