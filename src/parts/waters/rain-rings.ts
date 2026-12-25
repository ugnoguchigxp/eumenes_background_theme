/** The rings that rain draws on still water and on slow water. Needs `common` (../climate/glsl.ts). */
export const rainRings = /* glsl */ `
uniform float uRain;
/** Rings of the drops that fell on squares \`size\` metres wide. */
vec2 rings(vec2 p, float size, float key) {
	vec2 q = p / size;
	vec2 id = floor(q);
	float beat = 1.35;
	float own = hash(vec3(id, key));
	float t = uClock / beat + own;
	float drop = floor(t);
	float age = fract(t);
	vec2 at = id + 0.25 + 0.5 * vec2(hash(vec3(id, key + drop * 1.7)), hash(vec3(id, key + 5.0 + drop * 2.3)));
	vec2 off = (q - at) * size;
	float far = length(off);
	float ring = far - age * 0.24;
	float lets = step(hash(vec3(id, key + drop * 3.1)), uRain) * step(1e-3, uRain);
	float fades = (1.0 - age) * (1.0 - age) * smoothstep(0.0, 0.06, age);
	// (None comes over its square's edge.)
	vec2 to = min(q - id, 1.0 - (q - id));
	fades *= smoothstep(0.0, 0.12, min(to.x, to.y));
	return lets * fades * 0.42 * sin(ring * 190.0) * exp(-ring * ring * 5200.0) * off / max(far, 1e-3);
}
/** How the face leans by them at \`p\`; \`px\`: metres that a pixel covers there. */
vec2 rained(vec2 p, float px) {
	float close = 1.0 - smoothstep(0.012, 0.05, px);
	if (uRain < 0.001 || close <= 0.0) return vec2(0.0);
	return close * (rings(p, 0.52, 3.0) + rings(p + 0.31, 0.37, 11.0));
}
`;
