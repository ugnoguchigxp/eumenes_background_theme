/**
 * What the trees have let fall on the moss and by the paths, and nobody has swept up yet: a maple's leaves in autumn, a
 * cherry's petals in spring. `fallen(p, px, many)`: its colour at p, and how far it hides what is under it; `many`: how
 * thick it lies, 0 to 1. Needs `common` and `groundNoise`.
 */
export const fallenGlsl = /* glsl */ `
vec4 fallen(vec2 p, float px, float many) {
	float petals = smoothstep(0.3, 0.8, uBlossom);
	many *= max(petals, uAutumn) * (1.0 - uCover);
	// The wind has brought them together here and left few there.
	many *= 0.12 + 0.88 * smoothstep(0.36, 0.72, 0.7 * noise2(p * 0.31 + 40.0) + 0.3 * noise2(p * 1.3 + 9.0));
	if (many < 0.01) return vec4(0.0);
	float size = mix(0.042, 0.011, petals);
	float cell = mix(0.105, 0.036, petals);
	vec3 mean = mix(vec3(0.44, 0.24, 0.14), vec3(0.74, 0.62, 0.62), petals);
	float seen = 1.0 - smoothstep(0.25 * size, 0.9 * size, px);
	vec4 far = vec4(mean, 0.34 * many);
	if (seen <= 0.0) return far;
	vec4 own = vec4(0.0);
	for (int layer = 0; layer < 2; layer++) {
		vec2 q = p / cell + float(layer) * vec2(0.37, 0.61);
		vec2 from = floor(q - 0.5);
		for (int i = 0; i < 4; i++) {
			vec2 id = from + vec2(i % 2, i / 2);
			vec3 key = vec3(id, 71.0 + float(layer) * 13.0);
			if (hash(key) > many) continue;
			vec2 at = (q - id - 0.5 - 0.6 * (vec2(hash(key + 3.1), hash(key + 5.7)) - 0.5)) * cell;
			float r = length(at);
			if (r > size + px) continue;
			float turn = atan(at.y, at.x) + 6.2832 * hash(key + 1.3);
			// Five long fingers, or one rounded petal.
			float edge = size * (0.7 + 0.3 * hash(key + 7.9)) * mix(0.34 + 0.66 * pow(abs(cos(2.5 * turn)), 0.8), 0.8 + 0.2 * cos(turn), petals);
			float cover = clamp((edge - r) / max(px, 0.0008) + 0.5, 0.0, 1.0);
			if (cover <= 0.0) continue;
			float tone = hash(key + 9.3);
			vec3 leaf = tone < 0.6 ? mix(vec3(0.38, 0.14, 0.1), vec3(0.54, 0.26, 0.135), tone / 0.6) : mix(vec3(0.56, 0.39, 0.18), vec3(0.36, 0.26, 0.17), (tone - 0.6) / 0.4);
			vec3 colour = mix(leaf, mix(vec3(0.72, 0.56, 0.58), vec3(0.84, 0.77, 0.76), tone), petals);
			// (Darker along its ribs, and where it is bent down.)
			colour *= 0.82 + 0.3 * r / size;
			own = vec4(mix(own.rgb, colour, cover), max(own.a, cover));
		}
	}
	return mix(far, own, seen);
}
`;
