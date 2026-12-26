import { elementGlsl } from "../../elements/glsl";
import { metalMirror } from "../metal-mirror";
import { aFigure, airy, edged, laid, sized, type InElement } from "./base";
import { strewn } from "./air";

/** It falls: off every edge that has nothing under it, in sheets that break into strands. */
const manner = /* glsl */ `
#undef FIRE_REACH
#define FIRE_REACH(near) clamp(uMetre * 1.15 * sqrt(max(near, 0.0)), 0.09, 0.50)
#define FIRE_GOES(uv) vec3(0.0, -1.0, 1.05)
#define FIRE_WHIRLS_ALONG vec2(0.0, -1.0)
#define FIRE_WHIRLS 0.30
#define FIRE_COOLS(y) (0.42 + 0.3 * y)
#define FIRE_POINTED 0.35
`;

const parts = /* glsl */ `
/** How thick the water is there that falls before what is behind it: strands that run down with it. */
float eSheetOf(vec2 uv, vec4 there, float tall) {
	vec2 at = uv * vec2(uAspect, 1.0) / tall + vec2(0.0, uMoment * 1.55);
	float bend_ = vNoise(vec3(at.x * 5.0, at.y * 0.8, uMoment * 0.4)) - 0.5;
	float shows = 1.0 - smoothstep(0.10, 0.45, uTexel.y / tall * 58.0);
	float strands = vNoise(vec3((at.x + 0.10 * bend_) * 23.0, at.y * 1.5, uMoment * 0.5));
	float fine = mix(0.5, vNoise(vec3((at.x + 0.06 * bend_) * 58.0, at.y * 4.2 + uMoment * 0.8, 7.0)), shows);
	return smoothstep(0.02, 0.40, there.r) * clamp(1.75 * (0.70 * strands + 0.36 * fine) - 0.34 + 0.35 * there.r, 0.0, 1.0);
}
${sized("eSheet", "float")}
/** What is seen of it: what is behind it, bent aside, with the light on its strands; and how far it hides that. */
vec4 eFalls(vec2 uv, vec3 behind, float light) {
	float h = eSheet(uv);
	if (h < 0.01) return vec4(0.0);
	vec2 o = uTexel * max(1.0, uPixels) * 1.4;
	vec2 rise = vec2(eSheet(uv + vec2(o.x, 0.0)) - h, eSheet(uv + vec2(0.0, o.y)) - h);
	vec2 aside = -rise * 0.045;
	vec3 through = covers < 1.0 ? behind : shownAt(clamp(uv + eAside_(aside), vec2(0.001), vec2(0.999)));
	float much = smoothstep(0.03, 0.30, h);
	// (It is seen through water as all else is.)
	if (covers >= 1.0) through = mix(vec3(eLuma(through)), through, 0.45) * vec3(0.74, 0.93, 0.96);
	vec3 c = through * mix(vec3(1.0), vec3(0.60, 0.82, 0.84), 0.85 * h) + vec3(0.05, 0.095, 0.105) * h * (0.35 + light);
	// The sky in the side that is turned up, and the sun in a narrow line of it.
	float side = clamp(-rise.x * 1.5 + rise.y * 1.2, -1.0, 1.0);
	c += vec3(0.70, 0.80, 0.82) * (0.62 * smoothstep(0.10, 0.65, side) + 0.20 * h * h) * (0.30 + 0.80 * light);
	c -= 0.13 * smoothstep(0.10, 0.65, -side);
	float foam = smoothstep(0.80, 1.0, h);
	c = mix(c, vec3(0.80, 0.87, 0.88) * (0.40 + 0.60 * light), 0.50 * foam);
	return vec4(max(c, vec3(0.0)), 1.0) * much;
}
${strewn("eDrops", {
	cell: 0.25,
	steps: 30,
	share: 14,
	drifts: "vec3(0.0, -2.6 * uMoment, 0.0)",
	one: "it = aStreak(c, r, mix(0.0022, 0.0046, own.x), vec3(0.0, 0.055 + 0.04 * own.y, 0.0), vec3(0.82, 0.90, 0.91));",
})}
`;

const whole = /* glsl */ `
${elementGlsl("water")}
${laid("water", 5)}
${airy}
#ifdef METAL_SCENE
${metalMirror}
#endif
#define eAside_(v) eOnPicture(v)
${parts}
vec3 eSky(vec2 uv, vec3 way, vec3 own) {
	// It is seen from under a sheet of water that hardly moves.
	vec3 waves = waterWaves(way.xz / (0.35 + abs(way.y)) * 1.6, 0.0, uMoment * 0.6);
	float high = smoothstep(-0.05, 0.6, way.y);
	vec3 c = mix(vec3(eLuma(own)), own, 0.55) * vec3(0.72, 0.91, 0.94);
	return c * (0.88 + 0.07 * high * min(waves.z, 3.0));
}
vec3 vision(vec2 uv) {
	covers = COVERS_AT(uv);
	Seen s = seenAt(uv);
	vec3 own = shownAt(uv), way = s.reach / s.far, c;
	if (s.open) c = eSky(uv, way, own);
	else {
		Grain g = eGrainOf(s);
		Seeing e = eSeeing(s, g);
		c = waterLit(g, e, own, eThrough(uv, 0.05 * eAside(e.facing - e.plain) - 0.012 * eAside(e.plain), own));
#ifdef METAL_SCENE
		// On what lies level it stands, and shows what is over it.
		float lies = smoothstep(0.80, 0.97, s.facing.y);
		if (lies > 0.0 && covers >= 1.0) {
			vec3 bent = eUnit(s.facing - 0.30 * g.slope), off = reflect(way, bent);
			vec4 mirror = off.y > 0.02 ? mirrorAt(uv, s.reach, off, 0.10) : vec4(0.0);
			float back = 0.05 + 0.95 * pow(1.0 - clamp(dot(bent, -way), 0.0, 1.0), 3.2);
			c = mix(c, mirror.rgb * vec3(0.80, 0.94, 0.95), lies * mirror.a * min(1.0, 0.18 + 1.05 * back) * 0.80);
		}
#endif
		c = mix(c, eSky(uv, way, own), eAir(uv, s));
	}
	c = min(c, 0.97);
	float near_ = texture2D(uAir, uv).w;
	if (near_ < 0.0002) return c;
	vec4 falls = eFalls(uv, c, eLuma(own)) * eShows(uv, s, 0.70);
	vec4 drops = eDrops(Ray(vec3(0.0), way, s.far)) * smoothstep(0.003, 0.05, near_) * 0.75;
	return eLaid(c, eBefore(drops, falls));
}
`;
/** From where it falls: the lower rim of whatever has nothing right under it. */
const hangs = /* glsl */ `
float eHangs(vec2 uv, Seen s, float wide) {
	float k = nearAt(s.reach), below = 0.0;
	for (int i = 1; i <= 2; i++) {
		vec2 q = uv - vec2(0.0, wide * 0.5 * float(i));
		below = max(below, openAt(q) ? 1.0 : 1.0 - nearAt(reachAt(q)) / k);
	}
	return smoothstep(0.04, 0.16, below);
}
`;
const fuel = /* glsl */ `
${elementGlsl("water")}
${laid("water", 5)}
${hangs}
vec4 vision(vec2 uv) {
	Seen s = seenAt(uv);
	if (s.open) return vec4(0.0, 0.0, 0.0, 1.0);
	// (Off a far shore it would be taller than all that is there.)
	float rim = eHangs(uv, s, 0.008) * (1.0 - smoothstep(30.0, 90.0, s.far));
	if (rim <= 0.0) return vec4(0.0, nearAt(s.reach), 0.0, 1.0);
	float size;
	vec3 at = eFolded(s, size);
	at.y *= 0.2;
	float patch_ = smoothstep(0.40, 0.58, vFbm(at * 1.1 + vec3(0.0, uMoment * 0.05, uMoment * 0.03)));
	float spot = smoothstep(0.30, 0.62, vNoise(at * 9.0 + vec3(0.0, uMoment * 0.5, 0.0)));
	// Leaves only drip.
	float busy = smoothstep(0.02, 0.10, lightAt(uv + uTexel * 3.0) - lightAt(uv - uTexel * 3.0));
	return vec4(rim * patch_ * (0.30 + 0.70 * spot) * (1.0 - 0.5 * busy), nearAt(s.reach), 0.0, 1.0);
}
`;

const figure = /* glsl */ `
${elementGlsl("water")}
${airy}
${aFigure}
#define eAside_(v) ((v) * vec2(uTexel.x / uTexel.y, 1.0))
${parts}
vec3 vision(vec2 uv) {
	covers = COVERS_AT(uv);
	float there = covers;
	vec3 body = covers > 0.0 ? shownAt(uv) : vec3(0.0);
	float near_ = texture2D(uAir, uv).w;
	if (near_ < 0.0002) return body;
	covers = 0.0;
	// Before what is behind the figure, which is another picture, it is clear, and seen by the light on its strands.
	vec4 falls = eFalls(uv, there > 0.0 ? body : vec3(0.16, 0.25, 0.28), there > 0.0 ? eLuma(body) : 0.80);
	covers = there;
	if (there > 0.0) falls *= 0.5;
	else falls *= 0.30 + 0.62 * smoothstep(0.30, 0.75, eLuma(falls.rgb));
	vec4 drops = eDrops(eRay(uv, 0.7)) * smoothstep(0.0008, 0.02, near_);
	return eLaid(body, eBefore(drops, falls));
}
`;
const figureFuel = /* glsl */ `
${edged}
${hangs}
vec4 vision(vec2 uv) {
	Seen s = seenAt(uv);
	if (s.open) return vec4(0.0, 0.0, 0.0, 1.0);
	vec3 at = s.reach + uLow;
	at.y *= 0.3;
	float patch_ = smoothstep(0.30, 0.55, vFbm(at * 5.0 + vec3(0.0, uMoment * 0.12, uMoment * 0.10)));
	float spot = smoothstep(0.30, 0.70, vNoise(at * 30.0 + vec3(0.0, uMoment * 0.7, uMoment * 0.2)));
	float rim = max(eHangs(uv, s, 0.014 * uMetre), 0.45 * outerAt(uv, 0.010));
	return vec4(rim * patch_ * (0.35 + 0.65 * spot), nearAt(s.reach), 0.0, 1.0);
}
`;
export const water: InElement = {
	whole: { manner, fuel, picture: whole },
	figure: {
		manner: manner.replace(
			"clamp(uMetre * 1.15 * sqrt(max(near, 0.0)), 0.09, 0.50)",
			"clamp(uMetre * 0.30, 0.03, 0.5)",
		),
		fuel: figureFuel,
		picture: figure,
	},
};
