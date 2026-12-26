import type { Element } from "../../elements/kinds";
import { fireParts } from "../fire";
import { airParts } from "./air";

export type Solid = Exclude<Element, "flame">;

/** What an element does to a picture, or to a figure by itself; each after `seen` (../picture.ts). */
export type Welling = {
	/** How what leaves the things goes through the air: macros of ../fire.ts, before all else. */
	manner: string;
	/** From where it leaves them: how much, and one over the depth. */
	fuel: string;
	/** The picture with what is in the air: `vec3 vision(vec2 uv)`. */
	picture: string;
};
/** Both ways that each is asked for. */
export type InElement = { whole: Welling; figure: Welling };

/**
 * A whole picture in one of the elements (../elements/glsl.ts). Its patterns are read where the things are in the
 * world, as large as shows from there: with every doubling of the way they double too, one size passing into the
 * next. Every so often they come back mirrored, so that the numbers stay small enough to be exact however far the eye
 * has come, and there is no seam. `near`: how far off, in metres, they are as large as they are said to be.
 */
export const laid = (element: Solid, near: number) => /* glsl */ `
#ifndef AIRY_AT
#define AIRY_AT(uv) 0.0
#endif
const vec3 E_UP = vec3(0.0, 1.0, 0.0);
/** The way that lies in the picture, of a way in the world: right and up, in its own heights. */
vec2 eAside(vec3 v) {
	vec3 right = eUnit(cross(uAhead, abs(uAhead.y) < 0.999 ? E_UP : vec3(0.0, 0.0, 1.0)));
	return vec2(dot(v, right), dot(v, cross(right, uAhead)));
}
vec2 eOnPicture(vec2 heights) {
	return heights * vec2(uTexel.x / uTexel.y, 1.0);
}
/** Where it is in the world, in sizes that go with how far off it is; mirrored every so often, as what lies on the things is. */
vec3 eFolded(Seen s, out float size) {
	size = exp2(floor(log2(max(s.far, 0.5)) + 0.5) - 1.0);
	float turn = 1024.0 * size;
	return abs(mod(mod(uHigh, 2.0 * turn) + uLow + s.reach, 2.0 * turn) - turn) / size;
}
/**
 * How far what is there is leaves, twigs or grass, 0 to 1, which are rims all over: round a place on a plain rim it goes
 * once from the near to the far and back.
 */
float eBusy(vec2 uv, Seen s) {
	float k = nearAt(s.reach), turns = 0.0, first = 0.0, last = 0.0;
	for (int i = 0; i < 8; i++) {
		float a = float(i) * 0.7853982;
		vec2 q = uv + 0.016 * vec2(cos(a) * uTexel.x / uTexel.y, sin(a));
		float side = openAt(q) || nearAt(reachAt(q)) < 0.94 * k ? 1.0 : 0.0;
		if (i == 0) first = side;
		else turns += abs(side - last);
		last = side;
	}
	return smoothstep(2.0, 5.0, turns + abs(first - last));
}
Grain eGrainAt(vec3 reach, vec3 facing, float foot, float size) {
	// (Only over the level: nothing is so high that it had to be, and what flows down would meet what flows up.)
	float turn = 2048.0 * size;
	vec3 at = uHigh + uLow + reach;
	at.xz = mod(mod(uHigh.xz, 2.0 * turn) + uLow.xz + reach.xz + vec2(0.37, 0.59) * turn, 2.0 * turn) - turn;
	vec3 way = vec3(1.0 - 2.0 * step(at.x, 0.0), 1.0, 1.0 - 2.0 * step(at.z, 0.0));
	// The wind is not mirrored: on both sides of such a line it has to have come as far.
	Grain g = ${element}Grain(Place(at * way / size, facing * way, E_UP, eBlows(E_UP), foot / size, uMoment));
	g.slope *= way;
	return g;
}
Grain eGrainOf(Seen s) {
	float level = log2(max(s.far, ${(near / 8).toFixed(3)}) / ${near.toFixed(1)});
	float over = smoothstep(0.65, 1.0, fract(level));
	vec3 across = max(abs(s.dx), abs(s.dy));
	float foot = min(max(across.x, max(across.y, across.z)), s.far * uAngle * 6.0);
	Grain g = Grain(vec3(0.0), vec3(0.0));
	for (int i = 0; i < 2; i++) {
		float share = i == 0 ? 1.0 - over : over;
		if (share <= 0.0) continue;
		Grain one = eGrainAt(s.reach, s.facing, foot, exp2(floor(level) + float(i)));
		g.slope += share * one.slope;
		g.much += share * one.much;
	}
	return g;
}
Seeing eSeeing(Seen s, Grain g) {
	return Seeing(eUnit(s.facing - g.slope), s.facing, -s.reach / s.far, E_UP, s.edge);
}
/** What is seen a little aside, if it is a thing as well. */
vec3 eThrough(vec2 uv, vec2 aside, vec3 own) {
	vec2 q = clamp(uv + eOnPicture(aside), vec2(0.001), vec2(0.999));
	return openAt(q) ? own : shownAt(q);
}
/** How much of what is seen there is only air. */
float eAir(vec2 uv, Seen s) {
	return max(0.8 * (1.0 - exp(-s.far / uWide)), AIRY_AT(uv));
}
`;

/**
 * Makes `<type> <name>(vec2 uv)` of `<name>Of(uv, there, tall)`, a pattern on what the air carries: there, what the heat
 * is; tall, its size, in heights of the picture. The sizes are each twice the one before, and go over into each other: one
 * that changed with every pixel, as how far off the things are does, would tear the pattern.
 */
export const sized = (name: string, type: "float" | "vec2") => /* glsl */ `
${type} ${name}(vec2 uv) {
	vec4 there = texture2D(uHeat, uv);
	if (there.r < 0.004) return ${type}(0.0);
	float level = log2(reachOf(there.g)), over = smoothstep(0.35, 0.65, fract(level)), tall = exp2(floor(level));
	${type} c = ${type}(0.0);
	if (over < 1.0) c += (1.0 - over) * ${name}Of(uv, there, tall);
	if (over > 0.0) c += over * ${name}Of(uv, there, 2.0 * tall);
	return c;
}
`;

/** What leaves the things, as the pictures of ../fire.ts have it, and what is laid over them with it. */
export const airy = /* glsl */ `
${fireParts}
${airParts}
/** What is in the air, laid over what is there: over a picture that hides only part of what is behind it, it hides more. */
vec3 eLaid(vec3 c, vec4 air) {
	air.a = max(air.a, (1.0 - covers) * min(max(air.r, max(air.g, air.b)), 1.0));
	float all_ = 1.0 - (1.0 - covers) * (1.0 - air.a);
	c = (c * covers * (1.0 - air.a) + air.rgb) / max(all_, 1e-3);
	covers = all_;
	return min(c, 0.97);
}
/** One before the other. */
vec4 eBefore(vec4 near, vec4 far) {
	return near + (1.0 - near.a) * far;
}
/**
 * How much is to be seen of what the air carries, 0 to 1: not what lies behind the things; and by so much less (0 to 1) where
 * all round is full of it too, as in a wood, or it would hide everything.
 */
float eShows(vec2 uv, Seen s, float less) {
	float full_ = 0.0;
	for (int i = 0; i < 10; i++) {
		float a = float(i) * 2.3999632, out_ = 0.17 * sqrt((float(i) + 0.5) / 10.0);
		full_ += smoothstep(0.08, 0.60, texture2D(uHeat, uv + out_ * vec2(cos(a) / uAspect, sin(a))).r) / 10.0;
	}
	return smoothstep(0.1, 0.4, texture2D(uHeat, uv).g / max(s.open ? 0.0 : nearAt(s.reach), 1e-9)) * (1.0 - less * smoothstep(0.50, 0.90, full_));
}
/**
 * How thick what the air carries is there, with its billows, that are finer than the picture that holds it: fine, how
 * many of them to its height tall; goes: which way they go along with it.
 */
float eBillowsOf(vec2 uv, float tall, float fine, vec2 goes) {
	vec4 there = texture2D(uHeat, uv);
	if (there.r < 0.004) return 0.0;
	vec2 at = uv * vec2(uAspect, 1.0) / tall - goes * uMoment;
	vec2 bend_ = vec2(vNoise(vec3(at * fine, uMoment * 0.5)), vNoise(vec3(at * fine + 31.0, uMoment * 0.5))) - 0.5;
	float d = texture2D(uHeat, uv + bend_ * tall * 0.10 / vec2(uAspect, 1.0)).r;
	float rag = vFbm(vec3(at * fine * 1.7 + bend_ * 1.6, uMoment * 0.4));
	return clamp(d * 1.30 - (1.20 - d) * rag * 0.80, 0.0, 1.0) * smoothstep(0.004, 0.10, there.r);
}
/** The same with how light it is on the side that is turned up to the light: 0 to 1. */
vec2 eLitBillows(vec2 uv, float fine, vec2 goes) {
	vec4 there = texture2D(uHeat, uv);
	if (there.r < 0.004) return vec2(0.0, 0.5);
	float level = log2(reachOf(there.g)), over = smoothstep(0.35, 0.65, fract(level));
	vec2 c = vec2(0.0);
	for (int i = 0; i < 2; i++) {
		float share = i == 0 ? 1.0 - over : over, tall = exp2(floor(level) + float(i));
		if (share <= 0.0) continue;
		float d = eBillowsOf(uv, tall, fine, goes);
		if (d <= 0.0) {
			c.y += share * 0.55;
			continue;
		}
		float beyond = eBillowsOf(uv + vec2(-0.35, 0.90) * tall * 0.09 / vec2(uAspect, 1.0), tall, fine, goes);
		c += share * vec2(d, clamp(0.55 + 0.75 * (d - beyond), 0.0, 1.0));
	}
	return c;
}
`;

/** A figure by itself: what its own materials have made of it, and how a pixel's ray goes past it. */
export const aFigure = /* glsl */ `
/** How far off the figure stands, in metres; and where its feet are before the eye, along the world's axes. */
uniform float uAway;
uniform vec3 uFeet;
// What flies there stays round the figure, and over the ground.
#undef A_THERE
#define A_THERE(at) ((1.0 - smoothstep(0.55, 1.0, length((at).xz - uFeet.xz))) * step(uFeet.y, (at).y) * (1.0 - smoothstep(1.7, 2.3, (at).y - uFeet.y)))
/** The ray, from a little before the figure on. */
Ray eRay(vec2 uv, float before) {
	vec3 lens = vec3(uv * 2.0 - 1.0, 1.0);
	vec3 way = eUnit(uOut * vec3(lens.xy * (1.0 - uLevel), 1.0));
	float first = max(uAway - before, 0.0);
	vec3 from = uOut * vec3(lens.xy * uLevel, 0.0) + way * first;
	return Ray(from, way, (openAt(uv) ? uAway + before : length(reachAt(uv) - uOut * vec3(lens.xy * uLevel, 0.0))) - first);
}
`;

/** Of a figure's fuel: how far something is its outline, as wide as that, in metres. */
export const edged = /* glsl */ `
uniform float uMetre;
float outerAt(vec2 uv, float metres) {
	// As wide as goes with the flames, of which uMetre says how large a metre is.
	vec2 wide = metres * uMetre * vec2(uTexel.x / uTexel.y, 1.0);
	float outer = 0.0;
	for (int i = 0; i < 8; i++) {
		float a = float(i) * 0.7853982;
		outer += openAt(uv + vec2(cos(a), sin(a)) * wide) ? 0.25 : 0.0;
	}
	return min(outer, 1.0);
}
`;
