(vec4 color, vec2 texCoord) {
	vec2 co = (gl_FragCoord.xy + displace) * 0.001;
	float r = fract(sin(dot(co, vec2(12.9898, 78.233))) * 43758.5453);
	float noi = pow(1.0 - pow(r, 0.2), 0.6);
	color.a = pow(color.a, 1.4) * (0.7 - noi * 0.3);
	return color;
}
