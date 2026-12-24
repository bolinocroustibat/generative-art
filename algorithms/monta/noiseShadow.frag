precision mediump float;

uniform float displace;

varying vec4 vertColor;

float rand(vec2 co){
    return fract(sin(dot(co.xy ,vec2(12.9898,78.233))) * 43758.5453);
}

void main() {
    vec4 color = vertColor;
    // Grain: alpha lowered by up to 20% from a per-pixel hash
    color.a = vertColor.a*(1.0-pow(rand((gl_FragCoord.xy+displace)*0.01), 1.2)*0.2);

    // Premultiplied output
    gl_FragColor = vec4(color.rgb * color.a, color.a);
}
