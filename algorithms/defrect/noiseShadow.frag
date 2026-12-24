precision mediump float;

varying vec4 vertColor;

uniform float displace;

float rand(vec2 co){
    return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
}

void main() {
    vec4 color = vertColor;
    // Grain: alpha scaled by 1 to 2 from a per-pixel hash
    color.a = min(1.0, vertColor.a*(1.0+pow(rand((gl_FragCoord.xy+displace)*0.001), 1.2)));

    // p5 blends premultiplied colors
    gl_FragColor = vec4(color.rgb * color.a, color.a);
}
