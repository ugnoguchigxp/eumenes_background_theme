import { floorFragmentOf } from "../town/floor-glsl";

/** The city's: slabs, tactile paving, gutters, grates, lanes and stains. */
const cityPaving = /* glsl */ `
/** The lines and arrows on a carriageway: three lanes on this side of the high road's pillars, two beyond them. */
float roadPaint(vec2 p, vec2 fw, float inward) {
	vec4 lines = abs(vec4(inward) - vec4(4.5, 15.1, 18.9, 26.4));
	vec3 dashes = abs(vec3(inward) - vec3(8.0, 11.5, 22.7));
	float edge = 0.06 + fw.y;
	float paint = 1.0 - smoothstep(0.06, edge, min(min(lines.x, lines.y), min(lines.z, lines.w)));
	paint = max(paint, (1.0 - smoothstep(0.06, edge, min(dashes.x, min(dashes.y, dashes.z)))) * step(fract(p.x / 9.0), 0.5));
	// Traffic keeps to the left: beside the walk it goes the walk's way where the road is on the right.
	bool over = inward > 17.0;
	float lane = over ? (inward < 22.7 ? 20.8 : 24.6) : (inward < 8.0 ? 6.25 : inward < 11.5 ? 9.75 : 13.3);
	vec2 q = vec2((mod(p.x, 48.0) - 24.0) * sign(p.y) * (over ? -1.0 : 1.0), abs(inward - lane));
	float arrow = step(q.y, 0.09) * step(-2.2, q.x) * step(q.x, 0.7) + step(q.y, 0.42 * (2.1 - q.x) / 1.4) * step(0.7, q.x) * step(q.x, 2.1);
	return max(paint, min(arrow, 1.0));
}
/** Stones of one size laid in rows, each row half a stone on from the last: how much of a seam is here (x) and each one's own tone (y). */
vec2 stones(vec2 p, vec2 size, vec2 fw, float gap, float fine) {
	vec2 q = p / size;
	q.x += 0.5 * mod(floor(q.y), 2.0);
	vec2 at = fract(q) * size;
	vec2 to = min(at, size - at);
	vec2 seam = 1.0 - smoothstep(vec2(gap * 0.5), vec2(gap) + fw, to);
	return vec2(max(seam.x, seam.y) * fine, hash(vec3(floor(q), 3.0)));
}
/** A painted line of half the width 'half_' where 'off' is nought, worn away in places. */
float painted(float off, float half_, float fw, float worn) {
	return (1.0 - smoothstep(half_, half_ + 0.01 + fw, abs(off))) * smoothstep(0.24, 0.42, worn);
}
const vec3 roadYellow = vec3(0.5, 0.38, 0.14);
const vec3 roadWhite = vec3(0.46, 0.455, 0.44);
/**
 * What the walk is laid with, by the street's sort (../town/light-glsl.ts, sectionAt): slabs with a line
 * to feel one's way by along an avenue, setts in a neon street, small flags in a market with
 * hatching before its stalls, planks on a bridge, polished stone in an arcade, tiles in a station, sheets of concrete with rails let in on a quay, and in a back street
 * asphalt that has been patched. Returns its colour; seam, tone and id are its stones'; iron: metal let into it.
 */
vec3 laid(vec2 p, vec2 fw, float fine, float inward, float wall, float sort, vec4 dirt, out float seam, out float tone, out vec2 id, out float iron) {
	iron = 0.0;
	if (sort > 8.5) {
		// A platform: pale tiles, two lines that lead to the gates, and by its edge one to feel and one not to pass.
		vec2 size = vec2(1.2, 0.6);
		vec2 cut = stones(p, size, fw, 0.006, fine);
		seam = cut.x * 0.8;
		tone = cut.y;
		id = floor(p / size);
		vec3 stone = vec3(0.35, 0.34, 0.335) * (0.86 + 0.22 * tone);
		stone = mix(stone, vec3(0.2, 0.36, 0.37), painted(inward + 2.35, 0.07, fw.y, 1.0));
		stone = mix(stone, vec3(0.5, 0.34, 0.14), painted(inward + 2.6, 0.07, fw.y, 1.0));
		float dots = smoothstep(0.34, 0.2, length(fract(p * 6.6) - 0.5)) * fine;
		stone = mix(stone, vec3(0.52, 0.42, 0.18) * (0.75 + 0.35 * dots), 1.0 - smoothstep(0.2, 0.21 + fw.y, abs(inward - 2.05)));
		return mix(stone, vec3(0.55), painted(inward - 2.62, 0.06, fw.y, 1.0));
	}
	if (sort > 7.5) {
		// An arcade's polished stone: chevrons down its middle between two lines of brass, plain slabs before the shops.
		float off = abs(inward);
		if (off > 2.6) {
			vec2 size = vec2(1.2, 1.2);
			vec2 cut = stones(p, size, fw, 0.006, fine);
			seam = cut.x * 0.7;
			tone = cut.y;
			id = floor(p / size);
			return mix(vec3(0.25, 0.235, 0.24) * (0.86 + 0.24 * tone), vec3(0.5, 0.38, 0.2), 1.0 - smoothstep(0.05, 0.06 + fw.y, off - 2.6));
		}
		float run = (p.x + off * 0.8) / 0.9;
		id = vec2(floor(run), sign(inward));
		tone = hash(vec3(id, 3.0));
		float to = min(min(fract(run), 1.0 - fract(run)) * 0.94, off);
		seam = (1.0 - smoothstep(0.004, 0.012 + max(fw.x, fw.y), to)) * fine * 0.7;
		float turn = mod(id.x, 4.0);
		vec3 stone = turn < 0.5 ? vec3(0.37, 0.34, 0.32) : turn < 1.5 ? vec3(0.23, 0.21, 0.22) : turn < 2.5 ? vec3(0.31, 0.24, 0.2) : vec3(0.23, 0.21, 0.22);
		return stone * (0.9 + 0.2 * tone);
	}
	if (sort > 6.5) {
		// A bridge's deck: planks across it between two strips of concrete, and joints that give.
		float strip = smoothstep(2.18, 2.2 + fw.y, abs(inward));
		float plank = p.x / 0.22;
		float to = min(fract(plank), 1.0 - fract(plank)) * 0.22;
		id = strip > 0.5 ? vec2(floor(p.x / 2.4), sign(inward)) : vec2(floor(plank), 0.0);
		tone = hash(vec3(id, 3.0));
		float far = 1.0 - smoothstep(0.05, 0.16, fw.x);
		float gap = (1.0 - smoothstep(0.006, 0.014 + fw.x, to)) * far;
		float cast_ = (1.0 - smoothstep(0.008, 0.016 + fw.x, abs(fract(p.x / 2.4) - 0.5) * 2.4)) * fine;
		seam = mix(gap, cast_, strip);
		vec3 board = vec3(0.17, 0.155, 0.15) * (0.8 + 0.4 * mix(0.5, tone, far));
		vec3 stone = vec3(0.3, 0.285, 0.28) * (0.84 + 0.24 * tone);
		stone = mix(stone, roadYellow * (0.75 + 0.5 * dirt.r), painted(abs(inward) - 2.36, 0.06, fw.y, dirt.a) * 0.9);
		iron = 1.0 - smoothstep(0.09, 0.1 + fw.x, abs(mod(p.x, 12.0) - 6.0));
		return mix(board, stone, strip);
	}
	if (sort > 3.5 && sort < 4.5) {
		// Setts, and every few metres a course of pale ones across.
		bool course = mod(p.x, 7.2) < 0.36;
		vec2 size = course ? vec2(0.36, 0.6) : vec2(0.24, 0.12);
		vec2 q = course ? vec2(mod(p.x, 7.2), p.y) : p;
		vec2 cut = stones(q, size, fw, 0.012, fine * (1.0 - smoothstep(0.02, 0.1, max(fw.x, fw.y))));
		seam = cut.x;
		tone = cut.y;
		id = floor(q / size);
		vec3 stone = course ? vec3(0.25, 0.237, 0.245) : mix(vec3(0.13, 0.122, 0.136), vec3(0.165, 0.143, 0.14), step(0.6, tone));
		// A drain down the middle, under a grating.
		float off = abs(inward + 0.2);
		iron = 1.0 - smoothstep(0.1, 0.11 + fw.y, off);
		return stone * (0.78 + 0.4 * mix(0.5, tone, fine));
	}
	if (sort > 4.5) {
		vec2 size = vec2(0.6, 0.6);
		vec2 cut = stones(p, size, fw, 0.008, fine);
		seam = cut.x;
		tone = cut.y;
		id = floor(p / size);
		vec3 stone = vec3(0.235, 0.215, 0.225) * (0.78 + 0.36 * tone);
		// Before the stalls the ground is hatched: nothing is to stand on it.
		float band = abs(wall - 3.05);
		float hatch = smoothstep(0.46, 0.5, abs(fract((p.x + inward) / 0.62) - 0.5) * 2.0);
		float paint = max(step(band, 0.2) * mix(0.5, hatch, fine), painted(band - 0.25, 0.035, fw.y, 1.0)) * smoothstep(0.26, 0.5, dirt.a);
		iron = (1.0 - smoothstep(0.12, 0.13 + fw.y, abs(wall - 2.5))) * step(0.12, fract(p.x / 3.0));
		return mix(stone, roadYellow * (0.7 + 0.5 * dirt.r), paint * 0.85);
	}
	if (sort > 2.5) {
		// Asphalt, dug up and laid again in one place and another.
		vec2 plot = vec2(5.2, 2.7);
		vec2 q = p / plot;
		q.x += 0.37 * floor(q.y);
		id = floor(q);
		tone = hash(vec3(id, 3.0));
		vec2 lo = vec2(hash(vec3(id, 4.0)), hash(vec3(id, 5.0))) * 0.35;
		vec2 hi = lo + 0.3 + 0.35 * vec2(hash(vec3(id, 6.0)), hash(vec3(id, 7.0)));
		vec2 at = fract(q);
		vec2 deep = min(at - lo, hi - at) * plot;
		float in_ = min(deep.x, deep.y);
		float patched = step(0.42, tone) * smoothstep(-0.01, 0.01 + fw.y, in_);
		seam = step(0.42, tone) * (1.0 - smoothstep(0.02, 0.035 + fw.y, abs(in_))) * fine;
		vec3 stone = vec3(0.19, 0.18, 0.185) * mix(1.0, mix(0.62, 1.28, fract(tone * 7.0)), patched);
		// Lids of the drains.
		vec2 lid = vec2(mod(p.x + 4.0, 15.0) - 7.5, inward + 0.9 * sign(hash(vec3(floor((p.x + 4.0) / 15.0), 1.0, 2.0)) - 0.5));
		float r = length(lid);
		iron = 1.0 - smoothstep(0.33, 0.34 + fw.y, r);
		seam = max(seam, (1.0 - smoothstep(0.02, 0.03 + fw.y, abs(r - 0.36))) * fine);
		return mix(stone, roadWhite * (0.7 + 0.5 * dirt.r), painted(wall - 1.15, 0.06, fw.y, dirt.a) * 0.8);
	}
	if (sort > 1.5) {
		// Sheets of concrete cast on the spot; two rails for the cranes there once were.
		vec2 size = vec2(5.0, 3.55);
		vec2 q = vec2(p.x, inward - 0.65);
		vec2 at = abs(fract(q / size) - 0.5) * size;
		vec2 to = size * 0.5 - at;
		seam = max(1.0 - smoothstep(0.008, 0.018 + fw.x, to.x), 1.0 - smoothstep(0.008, 0.018 + fw.y, to.y)) * fine;
		id = floor(q / size);
		tone = hash(vec3(id, 3.0));
		vec3 stone = vec3(0.3, 0.285, 0.28) * (0.82 + 0.26 * tone);
		stone *= 1.0 - 0.25 * smoothstep(0.55, 0.8, texture2D(uGrime, p.yx / vec2(2.6, 14.0)).b);
		float rail = min(abs(inward + 1.9), abs(inward - 0.35));
		iron = 1.0 - smoothstep(0.045, 0.055 + fw.y, rail);
		seam = max(seam, (1.0 - smoothstep(0.08, 0.09 + fw.y, rail)) * (1.0 - iron));
		stone = mix(stone, roadYellow * (0.75 + 0.5 * dirt.r), painted(inward - 1.95, 0.07, fw.y, dirt.a) * 0.9);
		// Now and then a bay marked out in white.
		float bay = mod(p.x, 40.0);
		float hatch = step(0.5, fract((p.x - inward) / 0.9));
		float box_ = step(bay, 5.0) * step(-0.0, inward - 0.75) * step(inward, 1.75);
		return mix(stone, roadWhite * (0.7 + 0.5 * dirt.r), box_ * mix(0.5, hatch, fine) * smoothstep(0.3, 0.5, dirt.a) * 0.7);
	}
	vec2 slab = vec2(1.2, 0.8);
	vec2 cut = stones(p, slab, fw, 0.008, fine);
	seam = cut.x;
	tone = cut.y;
	vec2 q = p / slab;
	id = floor(vec2(q.x + 0.5 * mod(floor(q.y), 2.0), q.y));
	// Here and there a slab was laid anew.
	return vec3(0.3, 0.27, 0.285) * (0.8 + 0.3 * tone) * (tone > 0.93 ? 1.25 : 1.0);
}
/** p: s and u; inward: metres from the middle towards the open side; wall: metres to the nearer houses' line; sort: the street's; wet: how wet it is there. */
Ground pavingAt(vec2 p, vec2 fw, float fine, float inward, float shut, float wall, float sort, bool road, float wet) {
	vec4 dirt = texture2D(uGrime, p / 3.3);
	vec4 broad = texture2D(uGrime, p / 17.0 + 0.31);
	vec3 colour = vec3(0.14, 0.13, 0.142);
	float tone = 0.5;
	float seam = 0.0;
	vec2 id = vec2(0.0);
	float iron = 0.0;
	if (!road) colour = laid(p, fw, fine, inward, wall, sort, dirt, seam, tone, id, iron);
	// (In a hall it is swept, and polished every night.)
	float soiled = sort > 7.5 ? 0.35 : 1.0;
	vec3 clean = colour;
	colour *= 0.62 + 0.5 * dirt.r + 0.3 * (dirt.g - 0.5) * fine + 0.35 * (dirt.a - 0.5) * fine;
	colour *= 0.7 + 0.6 * broad.r;
	// Chewed gum and oil.
	colour *= 1.0 - 0.3 * smoothstep(0.62, 0.7, texture2D(uGrime, p / 6.1 + 0.7).r);
	colour = mix(clean, colour, soiled);
	float pool = smoothstep(0.38, 0.72, fbm2(p * vec2(0.32, 0.55) + 4.0) * 0.8 + 0.2 * broad.b);
	// Wheels keep the carriageway swept: it is wet all over, and stands in few pools.
	pool *= smoothstep(0.15, 0.75, wet) * (road ? 0.3 : 1.0);
	float film = min(mix(0.5 + 0.3 * tone, 1.0, pool) * smoothstep(0.0, 0.55, wet), 1.0);
	float rough = mix(mix(0.24, 0.05 + 0.06 * tone + 0.05 * dirt.g, smoothstep(0.0, 0.6, wet)), 0.03, pool);
	// Each slab lies a little askew, and its face is rough: the lights in it break up.
	vec2 lean = (vec2(tone, hash(vec3(id, 8.0))) - 0.5) * vec2(0.028, 0.034) * (road ? 0.0 : 1.0);
	vec2 coarse = (dirt.gr - 0.5) * vec2(0.075, 0.045) + (texture2D(uGrime, p.yx / 1.9 + 0.43).gr - 0.5) * vec2(0.05, 0.06);
	vec3 n = normalize(vec3(lean.x + coarse.x * (1.0 - pool) * fine, 1.0, lean.y + coarse.y * (1.0 - pool) * fine));
	if (sort > 7.5) {
		film = 0.62 - 0.12 * dirt.r;
		rough = 0.035 + 0.05 * dirt.g;
		n = normalize(vec3(n.x * 0.3, 1.0, n.z * 0.3));
	}
	film *= 1.0 - 0.5 * seam;
	colour *= 1.0 - 0.45 * seam;
	if (road) {
		// Dry asphalt is grey, wet asphalt near black.
		colour *= mix(1.35, 0.72, smoothstep(0.0, 0.5, wet)) * (1.0 - 0.16 * smoothstep(0.35, 0.1, rutAt(inward)));
		colour = mix(colour, vec3(0.52, 0.51, 0.49) * (0.6 + 0.5 * dirt.r), roadPaint(p, fw, inward) * (0.55 + 0.4 * smoothstep(0.3, 0.5, dirt.a)));
	} else {
		float tactile = step(sort, 1.5) * step(abs(inward - 1.55), 0.3) * (1.0 - step(abs(fract((inward - 1.25) / 0.3 + 0.5) - 0.5) * 0.3, 0.012) * fine);
		vec2 dome = fract(p * vec2(6.6, 6.6)) - 0.5;
		vec3 yellow = vec3(0.4, 0.325, 0.18) * (0.55 + 0.6 * dirt.r + 0.3 * (dirt.a - 0.5)) * (1.0 + 0.45 * smoothstep(0.34, 0.2, length(dome)) * fine);
		colour = mix(colour, yellow, tactile);
		film *= 1.0 - 0.35 * tactile;
		// The gutter's grates along the closed side, and a wide one in the middle now and then.
		float gutter = step(abs(inward + shut - 0.75), 0.17) * step(0.25, fract(p.x / 9.0)) * step(sort, 4.5);
		vec2 wide = vec2(mod(p.x, 37.0) - 18.0, inward + 0.9);
		float grate = max(gutter, step(abs(wide.x), 0.9) * step(abs(wide.y), 0.55) * step(sort, 1.5));
		bool long_ = sort > 1.5 && sort < 2.5;
		float bars = step(0.45, fract(p.x * 13.0));
		colour = mix(colour, vec3(0.035) + 0.15 * mix(0.55, bars, fine), max(grate, long_ ? 0.0 : iron));
		if (long_) colour = mix(colour, vec3(0.3, 0.27, 0.26), iron);
		film *= 1.0 - 0.7 * grate;
		rough = mix(rough, 0.1, long_ ? iron : 0.0);
	}
	colour *= 1.0 - 0.35 * (1.0 - smoothstep(0.0, 0.8, wall));
	return Ground(colour, n, film, rough);
}
`;
export const floorFragment = floorFragmentOf(cityPaving, 5.2);
