/**
 * Water that stands in the shape of a thing. Its colour is what is left of the thing's own after some way through
 * water (Beer and Lambert's law); its skin runs down what stands and heaves on what lies.
 *
 * The net of light on it is what waves do to the sun's: each bit of them sends its light a little aside, and it is
 * as many times brighter where that falls as the bit has become smaller, the ratio of the areas (Olano et al.,
 * "Caustic volumes"; Yuksel and Keyser 2009). The waves are a sum of sines, so that this ratio, one over the
 * determinant of the way's derivative, is had exactly and at once.
 */
export const waterGlsl = /* glsl */ `
/** The waves at a place on the level: how they rise each way, and how light their net is there. */
vec3 waterWaves(vec2 at, float foot, float time) {
	vec2 rise = vec2(0.0);
	float net = 0.0;
	// First the waves over it, then the place their light has come from.
	vec2 q = at;
	for (int turn = 0; turn < 2; turn++) {
		vec2 g = vec2(0.0);
		vec3 bend = vec3(0.0);
		float k = 1.9;
		for (int i = 0; i < 7; i++) {
			float n = float(i), a = n * 2.399 + 0.4;
			vec2 way = vec2(cos(a), sin(a));
			float at_ = dot(way, q) * k - time * 0.85 * sqrt(k) + n * 1.7;
			float shown = 0.47 * (1.0 - smoothstep(0.4, 1.6, foot * k));
			g += way * cos(at_) * shown / k;
			bend -= sin(at_) * shown * vec3(way.x * way.x, way.y * way.y, way.x * way.y);
			k *= 1.33;
		}
		if (turn == 0) {
			rise = g;
			q = at - g;
		} else net = 1.0 / max(abs((1.0 + bend.x) * (1.0 + bend.y) - bend.z * bend.z), 0.16);
	}
	return vec3(rise, net);
}
Grain waterGrain(Place p) {
	float stands = 1.0 - smoothstep(0.35, 0.85, abs(dot(p.facing, p.up)));
	float high = dot(p.at, p.up);
	vec3 one, other;
	eLevel(p.up, one, other);
	vec2 level = vec2(dot(p.at, one), dot(p.at, other));
	// The sun stands aslant: its net lies on walls as well, drawn out.
	vec3 waves = waterWaves(level * 1.5 + high * vec2(0.62, 0.41), p.foot * 1.5, p.time);
	Grain g;
	g.slope = (1.0 - stands) * 0.42 * (one * waves.x + other * waves.y);
	float foam = 0.0;
	if (stands > 0.0) {
		// Strands that run down it, some faster than others.
		vec3 q = (p.at - p.up * high) * 3.4 + p.up * (high * 0.8 + p.time * 1.7);
		vec4 wide = vNoised(q), fine = vNoised(q * 2.7 + 5.0 + p.up * p.time * 1.6);
		float seen = 1.0 - smoothstep(0.15, 0.5, p.foot * 9.0);
		vec3 rise = wide.yzw + 0.8 * seen * fine.yzw;
		float along = dot(rise, p.up);
		g.slope += stands * 0.20 * ((rise - p.up * along) * 3.4 + p.up * along * 0.8);
		foam = stands * smoothstep(0.70, 0.98, 0.62 * wide.x + 0.5 * fine.x);
	}
	g.much = vec3(clamp((waves.z - 0.75) * 0.24, 0.0, 1.0), foam, stands);
	return g;
}
vec3 waterLit(Grain g, Seeing s, vec3 own, vec3 through) {
	float nv = clamp(dot(s.facing, s.eye), 0.0, 1.0);
	float bright = eLuma(own), lit = 0.28 + 0.72 * sqrt(bright);
	vec3 off = reflect(-s.eye, s.facing);
	vec3 sky = mix(vec3(0.17, 0.23, 0.26), vec3(0.72, 0.81, 0.84), smoothstep(-0.25, 0.75, dot(off, s.up))) * lit;
	// It is thickest where one looks straight into it.
	float thick = 0.45 + 1.15 * nv;
	vec3 left = exp(-thick * vec3(0.98, 0.50, 0.42));
	vec3 clear_ = mix(vec3(eLuma(through)), through, 0.62);
	vec3 body = clear_ * left + vec3(0.30, 0.45, 0.50) * (0.14 + 0.92 * bright) * (1.0 - left);
	body += vec3(0.56, 0.65, 0.65) * g.much.x * (0.10 + 0.72 * bright);
	float back = 0.03 + 0.97 * pow(1.0 - nv, 4.0);
	vec3 c = mix(body, sky, min(back * 1.15, 0.92));
	c = mix(c, vec3(0.80, 0.87, 0.88) * lit, max(0.42 * g.much.y, 0.34 * s.edge));
	float glint = pow(max(dot(off, eLamp(s)), 0.0), 70.0);
	return c + vec3(0.88, 0.94, 0.93) * glint * (0.12 + 0.75 * bright);
}
`;
