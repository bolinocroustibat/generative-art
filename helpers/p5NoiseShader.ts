// p5's noise() on the GPU, for sketches that sample it at hundreds of thousands of vertices a
// frame. p5's noise is a value noise over a table of 4096 random values filled by p.noiseSeed;
// noiseTable rebuilds that table and P5_NOISE_GLSL reads it the same way p.noise does, so a
// shader gives the same values as p.noise for the same seed (to float precision).

// The size of p5's noise table, minus one (used as a mask)
const SIZE_MASK = 4095

/**
 * The table p.noiseSeed(seed) fills: 4096 values from a linear congruential generator.
 */
export const noiseTable = (seed: number): Float32Array => {
	const m = 4294967296
	const a = 1664525
	const c = 1013904223
	let z = seed >>> 0
	const table = new Float32Array(SIZE_MASK + 1)
	for (let i = 0; i <= SIZE_MASK; i++) {
		z = (a * z + c) % m
		table[i] = z / m
	}
	return table
}

/**
 * Uploads the table as a 64 x 64 single-channel float texture, read with texelFetch.
 */
export const uploadNoiseTable = (
	gl: WebGL2RenderingContext,
	table: Float32Array,
	texture: WebGLTexture | null = null,
): WebGLTexture => {
	const target = texture ?? gl.createTexture()
	if (!target) throw new Error("Could not create texture")
	gl.bindTexture(gl.TEXTURE_2D, target)
	gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1)
	gl.texImage2D(gl.TEXTURE_2D, 0, gl.R32F, 64, 64, 0, gl.RED, gl.FLOAT, table)
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
	gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
	gl.bindTexture(gl.TEXTURE_2D, null)
	return target
}

/**
 * GLSL ES 3.00: `float p5Noise(vec3 v, int octaves, float falloff)`, p.noise(x, y, z) with
 * p.noiseDetail(octaves, falloff), reading the table from the sampler `uNoiseTable`.
 */
export const P5_NOISE_GLSL = `
uniform highp sampler2D uNoiseTable;

float noiseAt(int i) {
	i &= ${SIZE_MASK};
	return texelFetch(uNoiseTable, ivec2(i & 63, i >> 6), 0).r;
}

float scaledCosine(float i) {
	return 0.5 * (1.0 - cos(i * 3.141592653589793));
}

float p5Noise(vec3 v, int octaves, float falloff) {
	v = abs(v);
	ivec3 vi = ivec3(floor(v));
	vec3 vf = v - floor(v);
	float r = 0.0;
	float ampl = 0.5;
	for (int o = 0; o < 8; o++) {
		if (o >= octaves) break;
		int of = vi.x + (vi.y << 4) + (vi.z << 8);
		float rxf = scaledCosine(vf.x);
		float ryf = scaledCosine(vf.y);
		float n1 = noiseAt(of);
		n1 += rxf * (noiseAt(of + 1) - n1);
		float n2 = noiseAt(of + 16);
		n2 += rxf * (noiseAt(of + 17) - n2);
		n1 += ryf * (n2 - n1);
		of += 256;
		n2 = noiseAt(of);
		n2 += rxf * (noiseAt(of + 1) - n2);
		float n3 = noiseAt(of + 16);
		n3 += rxf * (noiseAt(of + 17) - n3);
		n2 += ryf * (n3 - n2);
		n1 += scaledCosine(vf.z) * (n2 - n1);
		r += n1 * ampl;
		ampl *= falloff;
		vi <<= 1;
		vf *= 2.0;
		if (vf.x >= 1.0) { vi.x++; vf.x -= 1.0; }
		if (vf.y >= 1.0) { vi.y++; vf.y -= 1.0; }
		if (vf.z >= 1.0) { vi.z++; vf.z -= 1.0; }
	}
	return r;
}
`
