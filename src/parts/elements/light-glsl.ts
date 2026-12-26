/**
 * Light that has taken on the shape of a thing. It is seen by its own dark: what lay in the shade is deep and warm, and
 * what the light fell on gives it back. Its rims, where one looks through the most of it, are the brightest.
 */
export const lightGlsl = /* glsl */ `
Grain lightGrain(Place p) {
	vec3 q = p.at * 1.3 - p.up * p.time * 0.16;
	vec4 drift = vNoised(q);
	float veil = vFbm(q * 1.6 + drift.yzw * 0.35);
	// Motes that rise in it: in each cell at most one, that comes and goes slowly.
	vec3 r = p.at * 7.0 - p.up * p.time * 0.8, cell = floor(r);
	float own = vHash3(cell);
	vec3 to = 0.25 + 0.5 * fract(own * vec3(7.0, 31.0, 73.0)) - fract(r);
	float wide = 0.055 + 0.07 * fract(own * 91.0) + 3.0 * p.foot;
	float mote = step(0.70, own) * (1.0 - smoothstep(0.2 * wide, wide, length(to))) * (0.5 + 0.5 * sin(p.time * (0.7 + own) + own * 60.0));
	Grain g;
	g.slope = vec3(0.0);
	g.much = vec3(veil, mote * (1.0 - smoothstep(0.02, 0.09, p.foot)), 0.0);
	return g;
}
vec3 lightLit(Grain g, Seeing s, vec3 own, vec3 through) {
	float nv = clamp(dot(s.facing, s.eye), 0.0, 1.0);
	float bright = eLuma(own);
	float l = clamp(pow(bright, 1.15) + 0.16 * (g.much.x - 0.45) * smoothstep(0.0, 0.3, bright), 0.0, 1.0);
	vec3 c = mix(vec3(0.075, 0.062, 0.060), vec3(0.365, 0.33, 0.29), smoothstep(0.0, 0.40, l));
	c = mix(c, vec3(0.86, 0.805, 0.71), smoothstep(0.30, 0.86, l));
	c = mix(c, vec3(1.0, 0.965, 0.87), smoothstep(0.78, 1.0, l));
	// Some of the thing's own hue is left, or all would be a brown photograph.
	c *= clamp(1.0 + 0.70 * (own - bright) / max(bright, 0.22), 0.55, 1.5);
	float rim = pow(1.0 - nv, 2.8);
	c += vec3(1.0, 0.90, 0.68) * (0.46 * rim + 0.40 * s.edge) * (0.30 + 0.70 * smoothstep(0.05, 0.6, bright));
	return c + vec3(1.0, 0.94, 0.80) * g.much.y * 0.45;
}
/** Of a thing by itself, which is lit from within: white where one looks into it, and golden towards its rims. */
vec3 lightWithin(vec3 c, float nv, float veil, float much) {
	float bright = eLuma(c), core = pow(nv, 1.8) * (0.55 + 0.9 * veil);
	c += (1.0 - 0.75 * c) * vec3(1.0, 0.955, 0.84) * 0.62 * core * much * (0.25 + 0.75 * smoothstep(0.05, 0.7, bright));
	return c + (1.0 - 0.8 * c) * vec3(1.0, 0.78, 0.42) * 0.50 * pow(1.0 - nv, 1.6) * much;
}
`;
