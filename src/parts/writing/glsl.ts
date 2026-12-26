/**
 * Chalk on slate and ink on enamel, near enough to see the tooth of the board in a stroke: what is finer than a pixel
 * comes to its mean. Each is the body of a shader that sets `diffuseColor`, its colour there already, for a place `writeAt` on
 * the board, in metres from its middle. A stroke knows `writeOn` and `writeOwn`, as ../../algorithms/writing/ribbons.ts
 * tells; and what is on the board without being written knows `writeWiped`, 0 to 1, and `writeSize`, how large the board is.
 */
export const head = /* glsl */ `
varying vec2 writeAt;
float writeHash(vec2 p) {
	vec3 q = fract(vec3(p.xyx) * 0.1031);
	q += dot(q, q.yzx + 33.33);
	return fract((q.x + q.y) * q.z);
}
float writeNoise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = p - i;
	f = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(writeHash(i), writeHash(i + vec2(1, 0)), f.x),
		mix(writeHash(i + vec2(0, 1)), writeHash(i + vec2(1, 1)), f.x),
		f.y
	);
}
float writeSeen(vec2 p) {
	return 1.0 - smoothstep(0.35, 1.1, max(length(dFdx(p)), length(dFdy(p))));
}
float writeGrain(vec2 p) {
	return mix(0.5, writeNoise(p), writeSeen(p));
}
/** The tooth of a slate: fine, and less so for whoever is further away. */
float writeTooth() {
	return 0.4 * writeGrain(writeAt / 0.00042) + 0.35 * writeGrain(writeAt / 0.001 + 7.0) + 0.25 * writeGrain(writeAt / 0.0021 + 3.0);
}`;
/** The same for strokes; so much of all that is written is there: `writeMuch`. */
export const strokeHead = /* glsl */ `
varying vec4 writeOn;
varying vec3 writeOwn;
uniform float writeMuch;
/** How far it is to the middle of the stroke, round its ends too. */
float writeOff() {
	return length(vec2(writeOn.x, max(0.0, max(-writeOn.y, writeOn.y - writeOn.z))));
}`;

const chalk = /* glsl */ `
	float w = writeOwn.y;
	float d = writeOff();
	// (The stick wears and crumbles: its edge wanders a little, and is frayed.)
	float edge = sign(writeOn.x) * 3.0 + writeOwn.x;
	d += w * 0.16 * (writeNoise(vec2(writeOn.y / 0.011, edge)) - 0.5);
	d += w * 0.3 * (writeGrain(writeAt / 0.0013) - 0.5);
	float soft = fwidth(d) * 0.75;
	float body = 1.0 - smoothstep(w * 0.8 - soft, w * 1.03 + soft, d);
	float tooth = writeTooth();
	// Hard grains in the stick leave lines along the stroke, and the hand presses more or less, the most as it sets it down.
	float lines = writeGrain(vec2(writeOn.x / 0.00042 + writeOwn.x * 5.0, writeOn.y / 0.02));
	float press = 0.6
		+ 0.24 * writeNoise(vec2(writeOn.y / 0.03, writeOwn.x * 1.7))
		+ 0.08 * exp(-max(writeOn.y, 0.0) / 0.004)
		- 0.12 * smoothstep(0.6, 1.0, writeOn.y / max(writeOn.z, 0.02));
	float side = d / w;
	float much = press - 0.26 * side * side + 0.34 * (lines - 0.5);
	float laid = mix(
		clamp(much * 1.12, 0.0, 1.0),
		smoothstep(-0.12, 0.12, much - tooth + 0.04),
		writeSeen(writeAt / 0.001)
	);
	float a = body * laid * 0.95;
	// (And dust beside it, as far as its ribbon goes.)
	float past = max(abs(writeOn.x), max(-writeOn.y, writeOn.y - writeOn.z)) / w;
	float dust = 0.11 * exp(-side * side * 0.62) * (0.4 + 1.2 * tooth) * (1.0 - smoothstep(1.5, 2.0, past));
	diffuseColor.rgb *= 0.9 + 0.14 * tooth;
	diffuseColor.a *= max(a, dust) * step(writeOn.w, writeMuch);`;
const pen = /* glsl */ `
	float w = writeOwn.y;
	float d = writeOff() + w * 0.1 * (writeNoise(vec2(writeOn.y / 0.004, sign(writeOn.x) * 3.0 + writeOwn.x)) - 0.5);
	float soft = fwidth(d) * 0.75;
	float body = 1.0 - smoothstep(w - soft - 0.0001, w + soft, d);
	// The felt leaves lines where it runs dry, and is wettest where it is set down and lifted off.
	float lines = writeGrain(vec2(writeOn.x / 0.00036 + writeOwn.x * 5.0, writeOn.y / 0.03));
	float wet = exp(-max(writeOn.y, 0.0) / 0.0025) + exp(-max(writeOn.z - writeOn.y, 0.0) / 0.002);
	float dry = smoothstep(0.4, 0.85, writeNoise(vec2(writeOn.y / 0.035, writeOwn.x * 2.3)));
	float a = 0.9 + 0.08 * wet - (0.1 + 0.3 * dry) * smoothstep(0.4, 0.8, lines);
	diffuseColor.a *= body * clamp(a, 0.0, 0.97) * step(writeOn.w, writeMuch);`;
export const strokes = { chalk, pen } as const;

/** What the wiper left: a haze, and in it the bands of its last strokes. */
const haze = /* glsl */ `
	float haze = 0.45 * writeNoise(writeAt * 2.3) + 0.35 * writeNoise(writeAt * 6.0 + 4.0) + 0.2 * writeNoise(writeAt * 15.0);
	float band = 0.0;
	for (int i = 0; i < 12; i++) {
		float k = float(i);
		float turn = (writeHash(vec2(k, 3.0)) - 0.5) * 0.9;
		vec2 p = writeAt - (vec2(writeHash(vec2(k, 1.0)), writeHash(vec2(k, 2.0))) - 0.5) * writeSize;
		p = mat2(cos(turn), -sin(turn), sin(turn), cos(turn)) * p;
		p.y += 0.25 * p.x * p.x;
		float there = smoothstep(0.075, 0.055, abs(p.y)) * smoothstep(0.55, 0.3, abs(p.x));
		float edge = smoothstep(0.045, 0.062, abs(p.y));
		band = max(band, there * (0.35 + 0.5 * writeNoise(vec2(p.y / 0.004, p.x / 0.4 + k)) + 0.5 * edge));
	}
	float tooth = writeTooth();
	diffuseColor.a *= 0.09 * tooth + writeWiped * (0.03 + 0.15 * haze * haze + 0.08 * band) * (0.7 + 0.6 * tooth);`;
const smears = /* glsl */ `
	float smear = smoothstep(0.55, 0.85, writeNoise(vec2(writeAt.x * 3.0 + writeAt.y, writeAt.y * 22.0)))
		* smoothstep(0.4, 0.8, writeNoise(writeAt * 2.6 + 9.0));
	diffuseColor.a *= writeWiped * (0.02 * writeNoise(writeAt * 1.7) + 0.15 * smear);`;
export const wiped = { chalk: haze, pen: smears } as const;
