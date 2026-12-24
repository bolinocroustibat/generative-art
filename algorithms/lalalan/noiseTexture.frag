(vec4 color, vec2 texCoord) {
	// Per-pixel grain that darkens red and fades alpha
	vec2 co = (gl_FragCoord.xy + displace) * 0.001;
	float r = fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
	float noi = 1.0 - pow(r, 3.0);
	color.r *= noi;
	color.a *= noi;
	return color;
}
