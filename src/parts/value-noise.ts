/**
 * Smooth noise that is written twice: in TypeScript (../algorithms/value-noise.ts), where a height or a place is
 * asked for, and in GLSL, where things are drawn. Both use the same integer hash, so the two agree to
 * within float rounding.
 */
import { OFFSET } from "../algorithms/value-noise";

export {
	fbm2,
	hash2,
	mixSeed,
	noise2,
	random,
	ridge2,
} from "../algorithms/value-noise";

/** The same functions in GLSL 3.00. */
export const noiseGlsl = /* glsl */ `
uint hashU(uint x) {
	x ^= x >> 16u;
	x *= 0x7feb352du;
	x ^= x >> 15u;
	x *= 0x846ca68bu;
	x ^= x >> 16u;
	return x;
}
float hash2(ivec2 cell, uint seed) {
	uint x = uint(cell.x + ${OFFSET});
	uint y = uint(cell.y + ${OFFSET});
	return float(hashU(((x * 1597334677u) ^ (y * 3812015801u)) + seed)) / 4294967295.0;
}
float fade1(float t) { return t * t * t * (t * (t * 6.0 - 15.0) + 10.0); }
float noise2(vec2 p, uint seed) {
	vec2 i = floor(p);
	vec2 f = p - i;
	ivec2 c = ivec2(i);
	float a = hash2(c, seed);
	float b = hash2(c + ivec2(1, 0), seed);
	float d0 = hash2(c + ivec2(0, 1), seed);
	float e = hash2(c + ivec2(1, 1), seed);
	float fx = fade1(f.x);
	float fy = fade1(f.y);
	return a + (b - a) * fx + (d0 - a) * fy + (a - b - d0 + e) * fx * fy;
}
float fbm2(vec2 p, uint seed) {
	float sum = 0.0;
	float amplitude = 0.5;
	float scale = 1.0;
	for (int i = 0; i < 4; i++) {
		float k = float(i);
		sum += amplitude * noise2(p * scale + vec2(k * 17.3, -k * 9.1), seed);
		scale *= 2.03;
		amplitude *= 0.5;
	}
	return sum / 0.9375;
}
float ridge2(vec2 p, uint seed) {
	float n = noise2(p, seed) * 2.0 - 1.0;
	float m = noise2(p * 2.1 + vec2(5.2, -3.7), seed) * 2.0 - 1.0;
	float a = 1.0 - abs(n);
	float b = 1.0 - abs(m);
	return a * a * 0.7 + b * b * 0.3;
}
`;
