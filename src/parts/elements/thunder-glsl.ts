/**
 * What a storm has taken hold of: dark as under its cloud, with lightning that creeps over it. An arc lies where a noise
 * that changes all the time is at its middle, a jagged line that forks where another meets it. It wanders and does not
 * flash: a strong flicker is bad for some who see it.
 */
export const thunderGlsl = /* glsl */ `
/** How much of an arc is at a place in space, and of the light round it. foot: how far it is from a pixel to the next. */
vec2 thunderArcs(vec3 at, float foot, float time) {
	vec2 sum = vec2(0.0);
	for (int i = 0; i < 2; i++) {
		float k = i == 0 ? 1.15 : 2.9;
		vec3 q = at * k + float(i) * 17.0;
		// Here and there, and never for long at one place.
		float there = smoothstep(0.50, 0.66, vNoise(q * 0.55 + vec3(0.0, time * 0.32, time * 0.47)));
		if (there <= 0.0) continue;
		vec3 moves = vec3(time * 0.21, time * -0.17, time * 0.55);
		vec4 wide = vNoised(q + moves), fine = vNoised(q * 3.1 - moves * 1.7 + 5.0);
		float rag = vNoise(q * 8.3 + moves * 2.3), dust = vNoise(q * 19.0 - moves * 3.0);
		// (It rises all the way across, so that hardly any line of it closes to a ring.)
		vec3 rises = i == 0 ? vec3(0.62, 0.45, 0.54) : vec3(-0.45, 0.66, 0.50);
		float v = fract(dot(q, rises) + wide.x + 0.30 * (fine.x - 0.5) + 0.13 * (rag - 0.5) + 0.06 * (dust - 0.5)) - 0.5;
		// How far off its line is, in metres.
		float off = abs(v) / (max(length(rises + wide.yzw + 0.55 * fine.yzw), 0.55) * k);
		float thick = 0.006 / sqrt(k);
		float line = (1.0 - smoothstep(thick * 0.4, thick * 0.4 + max(thick, 1.1 * foot), off)) * min(1.0, thick * 2.2 / max(foot, 1e-6));
		sum = max(sum, there * vec2(line, exp(-off * 16.0 * sqrt(k)) * 0.55));
	}
	return sum;
}
Grain thunderGrain(Place p) {
	Grain g;
	g.slope = vec3(0.0);
	g.much = vec3(thunderArcs(p.at, p.foot, p.time), 0.0);
	return g;
}
/** An arc's own light. */
vec3 thunderGlow(vec2 arc) {
	return vec3(0.96, 0.96, 1.0) * arc.x + vec3(0.33, 0.37, 0.60) * arc.y;
}
vec3 thunderLit(Grain g, Seeing s, vec3 own, vec3 through) {
	float nv = clamp(dot(s.facing, s.eye), 0.0, 1.0);
	float bright = eLuma(own);
	vec3 seen = mix(vec3(bright), own, 0.40);
	vec3 c = vec3(0.026, 0.030, 0.044) + pow(seen, vec3(1.18)) * vec3(0.50, 0.55, 0.67);
	float rim = pow(1.0 - nv, 2.8);
	c += vec3(0.40, 0.44, 0.60) * (0.50 * rim + 0.22 * s.edge) * (0.30 + 0.70 * bright);
	c = mix(c, vec3(0.86, 0.87, 0.93), 0.75 * smoothstep(0.86, 1.0, bright));
	return c + thunderGlow(g.much.xy);
}
`;
