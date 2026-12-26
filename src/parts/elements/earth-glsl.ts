/**
 * Broken stone and soil, in beds one over the other. The stones are the cells of points strewn in space (Worley
 * 1996). The cracks between them are as wide everywhere because they go by the true way to the border, and not by
 * how much farther the second point is than the first (Quilez, "Voronoi borders").
 */
export const earthGlsl = /* glsl */ `
/** The way from a stone's border to its neighbour, how far off that border is, and which stone it is. */
vec4 earthStone(vec3 q, out float own) {
	vec3 cell = floor(q), in_ = fract(q);
	float first = 9.0, second = 9.0;
	vec3 a = vec3(0.0), b = vec3(1.0);
	own = 0.0;
	for (int i = 0; i < 27; i++) {
		vec3 o = vec3(i % 3, (i / 3) % 3, i / 9) - 1.0;
		float h = vHash3(cell + o);
		vec3 to = o + 0.12 + 0.76 * fract(h * vec3(1.0, 57.31, 131.7)) - in_;
		float d = dot(to, to);
		if (d < first) {
			second = first;
			b = a;
			first = d;
			a = to;
			own = h;
		} else if (d < second) {
			second = d;
			b = to;
		}
	}
	vec3 across = eUnit(b - a);
	return vec4(across, dot(0.5 * (a + b), across));
}
Grain earthGrain(Place p) {
	float high = dot(p.at, p.up);
	vec4 wide = vNoised(p.at * 0.55);
	// (Turned against each other, or the lattice of the noise would show as a weave.)
	const mat3 one = mat3(0.36, 0.48, -0.80, -0.80, 0.60, 0.0, 0.48, 0.64, 0.60);
	const mat3 other = mat3(0.60, 0.0, 0.80, 0.48, 0.80, -0.36, -0.64, 0.60, 0.48);
	vec4 grain = vNoised(one * p.at * 6.3 + 20.0), fine = vNoised(other * p.at * 15.1 + 7.0);
	vec4 rough = vec4(0.62 * grain.x + 0.38 * fine.x, 0.75 * grain.yzw * one + 0.45 * fine.yzw * other);
	// Beds lie one over the other, not quite level; each is of a stone of its own.
	float bed = high * 0.95 + (wide.x - 0.5) * 1.7;
	float layer = vHash(vec2(floor(bed), 7.0)), in_ = fract(bed);
	// Where the ground was softer it has broken small, and elsewhere into slabs, flatter than they are wide.
	float small_ = step(0.62, vHash(vec2(floor(bed), 23.0)) * 0.75 + 0.5 * vNoise(p.at * 0.8 + 31.0));
	float size = mix(1.05, 2.9, small_);
	vec3 q = p.at * size + p.up * high * size * mix(1.1, 0.2, small_) + wide.yzw * 0.42 + rough.yzw * 0.035;
	float own;
	vec4 stone = earthStone(q, own);
	float soft = p.foot * size * 1.4;
	float seen = 1.0 - smoothstep(0.10, 0.45, soft);
	// Here and there the rock is still whole, and shows how it was laid down.
	float bare = smoothstep(0.47, 0.60, vNoise(p.at * vec3(0.55) + 47.0) + 0.10 * (rough.x - 0.5));
	seen *= 1.0 - bare;
	// Some cracks are closed, or filled with soil.
	float gap = 0.055 * smoothstep(0.25, 0.7, vNoise(p.at * 1.7 + 3.0)) + 0.008;
	float whole = smoothstep(gap * 0.3, gap + 0.03 + soft, stone.w);
	Grain g;
	vec3 falls = -stone.xyz * (1.0 - smoothstep(0.0, 0.17, stone.w));
	g.slope = 0.72 * seen * (falls + p.up * dot(falls, p.up) * 0.7);
	g.slope += 0.24 * rough.yzw * (1.0 - smoothstep(0.15, 0.5, p.foot * 12.0));
	// Between two beds there is a joint, to be seen from the side.
	float level = dot(p.facing, p.up);
	float joint = 1.0 - 0.35 * (1.0 - level * level) * (1.0 - smoothstep(0.0, 0.05 + p.foot * 2.0, min(in_, 1.0 - in_)));
	float laid_ = vNoise(vec3(high * 9.0 + 2.6 * wide.x + 0.8 * rough.x, layer * 40.0, 3.0));
	float upright = 1.0 - level * level;
	joint *= 1.0 - 0.30 * bare * upright * (1.0 - smoothstep(0.30, 0.52, laid_)) * (1.0 - smoothstep(0.2, 0.6, p.foot * 9.0));
	float tone = clamp(0.24 * bare * upright * (laid_ - 0.5) + 0.62 * layer + 0.22 * own + 0.40 * (rough.x - 0.35), 0.0, 1.0);
	float moss = smoothstep(0.35, 0.8, level) * smoothstep(0.48, 0.66, 0.6 * wide.x + 0.4 * vNoise(p.at * 3.1 + 9.0));
	g.much = vec3(mix(0.82, whole, seen) * joint, tone, moss * (0.35 + 0.65 * whole));
	return g;
}
vec3 earthLit(Grain g, Seeing s, vec3 own, vec3 through) {
	float bright = eLuma(own);
	vec3 stone = mix(vec3(0.47, 0.425, 0.38), vec3(0.80, 0.72, 0.61), g.much.y);
	vec3 c = mix(vec3(0.33, 0.265, 0.215), stone, g.much.x);
	c = mix(c, vec3(0.49, 0.52, 0.34), 0.75 * g.much.z);
	// A little of the thing's own hue is left in the stone.
	c *= clamp(1.0 + 0.55 * (own - bright) / max(bright, 0.18), 0.6, 1.5);
	c *= (0.20 + 1.02 * pow(bright, 0.75)) * eRelief(s);
	return c * (1.0 - 0.22 * s.edge);
}
`;
