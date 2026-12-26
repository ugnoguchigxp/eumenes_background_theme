/**
 * Darkness: a surface that keeps what light falls on it. It is known by its rims, which are cold and faint, and by
 * what little it had of light; and it wells up over the thing in patches that hide even that.
 */
export const darkGlsl = /* glsl */ `
Grain darkGrain(Place p) {
	// It stands longer than wide, as smoke does that clings to a wall.
	vec3 q = (p.at - p.up * dot(p.at, p.up) * 0.5) * 1.5 - p.up * p.time * 0.16;
	vec4 bend_ = vNoised(q * 0.8 + 4.0);
	float wells = vFbm(q + bend_.yzw * 0.6);
	// Veins of it run ahead of each patch.
	float vein = 1.0 - smoothstep(0.0, 0.055, abs(vFbm(q * 2.3 + bend_.yzw * 0.9 + 11.0) - 0.5));
	Grain g;
	g.slope = 0.5 * bend_.yzw * smoothstep(0.40, 0.55, wells);
	float covered = smoothstep(0.36, 0.66, wells + 0.16 * (vNoise(q * 6.0 + p.up * p.time * -0.3) - 0.5));
	g.much = vec3(covered, vein * smoothstep(0.30, 0.50, wells), 0.0);
	return g;
}
vec3 darkLit(Grain g, Seeing s, vec3 own, vec3 through) {
	float nv = clamp(dot(s.facing, s.eye), 0.0, 1.0);
	float bright = eLuma(own);
	vec3 seen = mix(vec3(bright), own, 0.30);
	vec3 c = pow(seen, vec3(1.12)) * vec3(0.80, 0.765, 0.865);
	c *= (1.0 - 0.80 * g.much.x) * (1.0 - 0.55 * g.much.y);
	// (Nothing is quite black: a thing would have holes.)
	c += vec3(0.032, 0.029, 0.040);
	float rim = pow(1.0 - nv, 3.2);
	c += vec3(0.40, 0.37, 0.49) * (0.60 * rim + 0.42 * s.edge) * (0.34 + 0.70 * bright);
	// A lamp still shines in it, cold and small.
	return mix(c, vec3(0.74, 0.71, 0.82), 0.8 * smoothstep(0.88, 1.0, bright) * (1.0 - 0.6 * g.much.x));
}
`;
