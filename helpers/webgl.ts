// Raw WebGL utilities for sketches that draw large batches outside p5's renderer

type GL = WebGLRenderingContext | WebGL2RenderingContext

export const compileShader = (
	gl: GL,
	type: number,
	source: string,
): WebGLShader => {
	const shader = gl.createShader(type)
	if (!shader) throw new Error("Could not create shader")
	gl.shaderSource(shader, source)
	gl.compileShader(shader)
	if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
		throw new Error(gl.getShaderInfoLog(shader) ?? "Shader error")
	}
	return shader
}

export const linkProgram = (
	gl: GL,
	vertexSource: string,
	fragmentSource: string,
): WebGLProgram => {
	const program = gl.createProgram()
	if (!program) throw new Error("Could not create program")
	gl.attachShader(program, compileShader(gl, gl.VERTEX_SHADER, vertexSource))
	gl.attachShader(
		program,
		compileShader(gl, gl.FRAGMENT_SHADER, fragmentSource),
	)
	gl.linkProgram(program)
	if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
		throw new Error(gl.getProgramInfoLog(program) ?? "Link error")
	}
	return program
}

// Product of two column-major 4x4 matrices
export const multiplyMat4 = (a: number[], b: number[]): number[] => {
	const out = new Array<number>(16).fill(0)
	for (let col = 0; col < 4; col++) {
		for (let row = 0; row < 4; row++) {
			let sum = 0
			for (let k = 0; k < 4; k++) sum += a[k * 4 + row] * b[col * 4 + k]
			out[col * 4 + row] = sum
		}
	}
	return out
}
