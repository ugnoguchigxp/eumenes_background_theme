/**
 * Air that has taken on the shape of a thing: its colour has thinned, and gusts go over it as they do over a meadow,
 * long in the way the wind goes, each with a lighter front.
 */
export const windGlsl = /* glsl */ `
Grain windGrain(Place p) {
	// Drawn out along the wind, and carried with it.
	vec3 q = p.at - p.blows * (dot(p.at, p.blows) * 0.72 + p.time * 0.62);
	vec4 bend_ = vNoised(q * 0.7 + 9.0);
	q += 0.55 * bend_.yzw;
	float gust = 0.62 * vNoise(q * 1.1) + 0.38 * vNoise(q * 2.7 + 5.0);
	float fine = 1.0 - smoothstep(0.1, 0.4, p.foot * 7.0);
	float strands = mix(0.5, vNoise(q * 5.0 + 2.0), fine);
	Grain g;
	g.slope = 0.10 * bend_.yzw;
	g.much = vec3(smoothstep(0.50, 0.74, gust + 0.30 * (strands - 0.5)), gust, 0.0);
	return g;
}
vec3 windLit(Grain g, Seeing s, vec3 own, vec3 through) {
	float nv = clamp(dot(s.facing, s.eye), 0.0, 1.0);
	vec3 seen = mix(own, through, 0.65);
	float bright = eLuma(seen);
	vec3 c = mix(vec3(bright), seen, 0.84) * vec3(0.93, 1.02, 0.98);
	c = 0.03 + 0.97 * c;
	c = mix(c, vec3(0.70, 0.80, 0.76) * (0.42 + 0.62 * bright), 0.46 * g.much.x);
	float rim = pow(1.0 - nv, 2.6);
	return mix(c, vec3(0.86, 0.93, 0.90), clamp(0.40 * rim + 0.12 * s.edge, 0.0, 0.7) * (0.35 + 0.65 * bright));
}
/** Threads of it that wind round a thing, thin and bright, each for a while; much: how much of them, 0 to 1. */
vec3 windThreads(vec3 c, vec3 at, vec3 blows, float foot, float time, float much) {
	vec3 q = at - blows * (dot(at, blows) * 0.82 + time * 0.55);
	vec4 bend_ = vNoised(q * 0.55 + 21.0);
	q += 0.75 * bend_.yzw;
	vec4 n = vNoised(q * 1.7);
	float off = abs(n.x - 0.5) / max(length(n.yzw) * 1.7, 0.6);
	float there = smoothstep(0.40, 0.62, vNoise(at * 0.9 - blows * time * 1.3 + 5.0));
	float thread = 1.0 - smoothstep(0.012, 0.035 + 1.2 * foot, off), veil = exp(-off * 11.0);
	return mix(c, vec3(0.94, 0.985, 0.965), much * there * (0.80 * thread + 0.42 * veil * (1.0 - thread)));
}
`;
