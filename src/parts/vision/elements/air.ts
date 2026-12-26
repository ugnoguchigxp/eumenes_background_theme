/**
 * What hangs or flies in the air before the things: leaves, stones, drops and motes, each a thing with a place and a
 * size, so that it passes behind what stands nearer. They are strewn in the cells of a lattice, one to a cell at the
 * most, and a ray goes from cell to cell (Amanatides and Woo 1987, "A fast voxel traversal algorithm for ray
 * tracing"): only what lies on its way is looked at, however many there are.
 */

/** Where the eye is in the air, and how a ray leaves it. After `seen`. */
export const airParts = /* glsl */ `
/** Where the eye is in the air that goes along with it, in metres (airedTo, ../fire.ts). */
uniform vec3 uAired;
// How much of what flies there is seen, 0 to 1; at: before the eye, in metres.
#define A_THERE(at) 1.0
const vec3 A_LAMP = vec3(-0.36, 0.86, 0.36);
/** From where a pixel's ray starts, before the eye, and which way it goes. */
struct Ray {
	vec3 from;
	vec3 way;
	/** How far it goes until it meets a thing. */
	float far;
};
/** How wide a pixel is that far off. */
float aPixel(float far) {
	return uAngle * mix(far, 1.0, uLevel);
}
vec3 aTurned(vec3 v, float a, float b) {
	v.xz = mat2(cos(a), sin(a), -sin(a), cos(a)) * v.xz;
	v.xy = mat2(cos(b), sin(b), -sin(b), cos(b)) * v.xy;
	return v;
}
/** c: from where the ray starts to the middle of the thing; wide: half its length. All answer with light that is already less by what they do not cover. */
vec4 aLeaf(vec3 c, Ray r, float wide, vec3 own, vec3 colour) {
	float b = dot(c, r.way);
	if (dot(c, c) - b * b > wide * wide) return vec4(0.0);
	// It tumbles, faster and slower by turns.
	float a = own.x * 40.0 + uMoment * (1.1 + 1.7 * own.y) + sin(uMoment * (1.3 + own.z) + own.y * 9.0);
	float e = own.z * 40.0 + uMoment * (0.7 + 1.5 * own.x);
	// (Not up at rest: the first of the turns is about that, and it would be seen from its edge for ever.)
	vec3 n = aTurned(vec3(0.0, 0.0, 1.0), a, e), along = aTurned(vec3(1.0, 0.0, 0.0), a, e);
	float k = dot(n, r.way);
	k = (k < 0.0 ? -1.0 : 1.0) * max(abs(k), 0.16);
	vec3 q = r.way * (dot(n, c) / k) - c;
	vec2 on = vec2(dot(q, along), dot(q, cross(n, along))) / wide;
	if (abs(on.x) > 1.0) return vec4(0.0);
	float soft = aPixel(b) * 1.3 / wide;
	float half_ = 0.40 * (1.0 - on.x * on.x) * (1.0 - 0.35 * on.x);
	float inside = 1.0 - smoothstep(-soft, soft, abs(on.y) - half_);
	float rib = 1.0 - smoothstep(0.015, 0.045 + soft, abs(on.y));
	// Light goes through it as well as off it.
	float lit = 0.62 + 0.42 * abs(dot(n, A_LAMP)) - 0.10 * rib + 0.10 * on.x;
	return vec4(colour * lit, 1.0) * inside;
}
/** A broken stone: what is left of a ball when flat cuts have been made from seven sides and their opposites. */
vec4 aStone(vec3 c, Ray r, float wide, vec3 own, vec3 colour) {
	float b = dot(c, r.way);
	if (dot(c, c) - b * b > wide * wide) return vec4(0.0);
	float a = own.x * 40.0 + uMoment * (0.25 + 0.5 * own.y), e = own.z * 40.0 + uMoment * (0.15 + 0.4 * own.x);
	vec3 way = aTurned(r.way, a, e), to = aTurned(c, a, e);
	float in_ = -1e9, out_ = 1e9, rough = own.y * 71.0;
	vec3 n = vec3(0.0);
	for (int i = 0; i < 7; i++) {
		vec3 side = i < 3 ? vec3(i == 0, i == 1, i == 2) : vec3(i == 3 || i == 4 ? 1.0 : -1.0, i == 3 || i == 5 ? 1.0 : -1.0, 1.0) * 0.57735;
		vec2 off = wide * (0.50 + 0.42 * fract(rough * vec2(1.7 + float(i), 3.1 + 2.0 * float(i))));
		float k = dot(side, way);
		k = abs(k) < 1e-4 ? 1e-4 : k;
		vec2 t = (dot(side, to) + vec2(off.x, -off.y)) / k;
		float first = min(t.x, t.y);
		if (first > in_) {
			in_ = first;
			n = side * (k > 0.0 ? -1.0 : 1.0);
		}
		out_ = min(out_, max(t.x, t.y));
	}
	if (out_ <= in_ || in_ > r.far || in_ < 0.0) return vec4(0.0);
	vec3 at = way * in_ - to;
	float grain = vNoise(at / wide * 5.0 + own * 60.0);
	// (The same turns backwards, for the light, which stands still.)
	vec3 lamp = aTurned(A_LAMP, a, e);
	float lit = 0.34 + 0.72 * max(dot(n, lamp), 0.0) + 0.16 * (grain - 0.5) + 0.10 * dot(n, -way);
	return vec4(colour * (0.82 + 0.36 * grain) * lit, 1.0) * smoothstep(0.0, 2.5 * aPixel(b), out_ - in_);
}
/** Something that falls or flies so fast that it is a line; goes: how far while the eye looks, in metres. */
vec4 aStreak(vec3 c, Ray r, float wide, vec3 goes, vec3 colour) {
	float all_ = max(length(goes), 1e-5);
	vec3 along = goes / all_;
	float k = dot(along, r.way), d = dot(c, r.way), e = dot(c, along);
	float s = clamp((k * d - e) / max(1.0 - k * k, 1e-3), -0.5 * all_, 0.5 * all_);
	vec3 at = c + along * s;
	float b = dot(at, r.way), off = sqrt(max(dot(at, at) - b * b, 0.0)), px = aPixel(b);
	// Thinner than a pixel, it is that much fainter.
	float thin = min(1.0, wide / px);
	float there = (1.0 - smoothstep(0.4, 1.0, off / max(wide, px))) * thin * (1.0 - pow(abs(2.0 * s / all_), 3.0));
	return vec4(colour, 1.0) * there;
}
/** A mote that gives light, with a little round it: it hides nothing. */
vec4 aMote(vec3 c, Ray r, float wide, vec3 colour) {
	float b = dot(c, r.way), off = sqrt(max(dot(c, c) - b * b, 0.0));
	float px = aPixel(b), w = max(wide, px * 0.9);
	float much = min(1.0, wide * wide / (w * w) * 1.6);
	return vec4(colour * much * (exp(-off * off / (w * w) * 2.2) + 0.16 * exp(-off / w * 1.1)), 0.0);
}
`;

/**
 * `vec4 <name>(Ray r)`: what a ray meets of what is strewn so. `cell`: how wide a cell is, a power of two of a metre;
 * `steps`: how many of them it goes through at the most; `share`: of how many in a hundred there is one; `drifts`: how
 * far all of them have come by now, in metres; `aside`: how far each lies from the middle of its cell, in cells (it has
 * to stay within it); `one`: what is there, from `c`, the way to its middle, and `own`, three numbers of its own, 0 to 1.
 */
export const strewn = (
	name: string,
	{
		cell,
		steps,
		share,
		drifts,
		aside = "0.56 * (own - 0.5)",
		one,
	}: {
		cell: number;
		steps: number;
		share: number;
		drifts: string;
		aside?: string;
		one: string;
	},
) => /* glsl */ `
vec4 ${name}(Ray r) {
	const float size = ${cell.toFixed(4)};
	vec3 p = mod(uAired + r.from - (${drifts}), 2048.0) / size;
	vec3 cell = floor(p), to = vec3(r.way.x < 0.0 ? -1.0 : 1.0, r.way.y < 0.0 ? -1.0 : 1.0, r.way.z < 0.0 ? -1.0 : 1.0);
	vec3 over = 1.0 / max(abs(r.way), vec3(1e-5)), next = (0.5 + to * (cell + 0.5 - p)) * over;
	float t = 0.0;
	vec4 sum = vec4(0.0);
	for (int i = 0; i < ${steps}; i++) {
		if (t * size > r.far || sum.a > 0.95) break;
		float lot = vHash3(cell);
		if (lot < ${(share / 100).toFixed(4)}) {
			vec3 own = vec3(vHash3(cell + 131.0), vHash3(cell + 57.0), vHash3(cell + 211.0));
			vec3 c = (cell + 0.5 + ${aside} - p) * size;
			float b = dot(c, r.way);
			if (b > 0.35 && b < r.far) {
				// Right before the eye, and where they end, they are not there all at once.
				float seen_ = smoothstep(0.35, 1.1, b) * (1.0 - smoothstep(0.55, 0.95, b / (size * ${(steps * 0.62).toFixed(2)}))) * A_THERE(r.from + c);
				vec4 it = vec4(0.0);
				${one}
				sum += (1.0 - sum.a) * seen_ * it;
			}
		}
		t = min(next.x, min(next.y, next.z));
		vec3 turns = step(next, vec3(t));
		cell += to * turns;
		next += over * turns;
	}
	return sum;
}
`;
