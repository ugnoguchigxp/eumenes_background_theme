import { elementGlsl } from "../../elements/glsl";
import { aFigure, airy, edged, laid, type InElement } from "./base";
import { strewn } from "./air";

/** Heavy: it wells up slowly, billows, and is long in going. */
const manner = /* glsl */ `
#undef FIRE_REACH
#define FIRE_REACH(near) clamp(uMetre * 0.95 * sqrt(max(near, 0.0)), 0.08, 0.44)
#define FIRE_GOES(uv) vec3(0.0, 1.0, 0.52)
#define FIRE_WHIRLS 1.5
#define FIRE_COOLS(y) (0.36 + 0.6 * y * y)
#define FIRE_POINTED 0.25
`;

const parts = /* glsl */ `
${strewn("eAshes", {
	cell: 0.5,
	steps: 18,
	share: 26,
	drifts: "vec3(0.06, 0.34, 0.04) * uMoment",
	aside: "0.36 * sin(uMoment * (0.35 + 0.5 * own) + own.yzx * 40.0)",
	one: "it = aLeaf(c, r, mix(0.006, 0.017, own.x * own.x), own, vec3(0.010, 0.008, 0.014));",
})}
/** What has welled up: black within, and seen by the cold light that lies on its billows and round its shores. */
vec4 eSmoke(vec2 uv) {
	vec2 lit = eLitBillows(uv, 2.9, vec2(0.0, 0.55));
	float much = smoothstep(0.0, 0.62, lit.x), shore = much * (1.0 - smoothstep(0.25, 0.95, lit.x));
	vec3 c = vec3(0.014, 0.012, 0.020) + vec3(0.47, 0.435, 0.56) * (0.60 * shore + 0.42 * lit.y) * smoothstep(0.38, 0.88, lit.y);
	return vec4(c, 1.0) * 0.95 * much;
}
`;

const whole = /* glsl */ `
${elementGlsl("dark")}
${laid("dark", 5)}
${airy}
${parts}
vec3 eSky(vec3 way, vec3 own) {
	vec3 q = way * vec3(2.2, 4.4, 2.2) + vec3(uMoment * 0.045, 0.0, uMoment * 0.03);
	vec4 bend_ = vNoised(q);
	float cloud = vFbm(q * 1.4 + bend_.yzw * 0.6), over = vFbm(q * 1.4 + bend_.yzw * 0.6 + vec3(-0.12, 0.30, 0.10));
	float bright = eLuma(own);
	// Black clouds before what little light there is.
	float gap = smoothstep(0.46, 0.68, cloud);
	vec3 c = vec3(0.016, 0.014, 0.021) + vec3(0.42, 0.40, 0.48) * pow(bright, 1.1) * gap;
	c += vec3(0.20, 0.185, 0.25) * clamp(0.5 + 2.4 * (over - cloud), 0.0, 1.0) * (0.12 + 0.5 * bright) * (1.0 - gap);
	return c + vec3(0.40, 0.37, 0.48) * smoothstep(0.93, 1.0, bright) * 0.5;
}
vec3 vision(vec2 uv) {
	covers = COVERS_AT(uv);
	Seen s = seenAt(uv);
	vec3 own = shownAt(uv), way = s.reach / s.far;
	float sky = s.open ? 1.0 : eAir(uv, s);
	vec3 c = sky > 0.004 ? eSky(way, own) : vec3(0.0);
	if (!s.open) {
		Grain g = eGrainOf(s);
		vec3 there = darkLit(g, eSeeing(s, g), own, own);
		// What is far off has been swallowed; the border comes and goes in billows.
		float edge_ = s.far * (0.75 + 0.7 * vFbm(way * 3.2 + vec3(0.0, -uMoment * 0.10, uMoment * 0.12)));
		float deep = covers < 1.0 ? 0.0 : 1.0 - exp(-edge_ * edge_ / (uWide * uWide * 0.0024));
		float lamp = smoothstep(0.86, 1.0, eLuma(own));
		there *= 1.0 - deep * (0.86 - 0.55 * lamp);
		c = mix(there, c, sky);
	}
	vec4 air = eAshes(Ray(vec3(0.0), way, s.far));
	if (texture2D(uAir, uv).w > 0.0002) air = eBefore(air, eSmoke(uv) * eShows(uv, s, 0.35));
	return eLaid(c, air);
}
`;
/** It wells up wherever hardly any light falls, in patches that wander, and off the rims of things. */
const fuel = /* glsl */ `
${elementGlsl("dark")}
${laid("dark", 5)}
vec4 vision(vec2 uv) {
	Seen s = seenAt(uv);
	if (s.open) return vec4(0.0, 0.0, 0.0, 1.0);
	float size;
	vec3 at = eFolded(s, size);
	float patch_ = smoothstep(0.42, 0.56, vFbm(at * 0.9 + vec3(0.0, uMoment * 0.04, uMoment * 0.09)));
	float spot = smoothstep(0.35, 0.72, vNoise(at * 4.0 + vec3(0.0, 0.0, uMoment * 0.6)));
	float shade = 1.0 - smoothstep(0.10, 0.62, lightAt(uv));
	// Of leaves and grass, which are all edges, it would hide everything.
	float busy = max(smoothstep(0.02, 0.2, s.edge), eBusy(uv, s));
	float ground = 0.35 + 0.65 * smoothstep(0.4, 0.9, s.facing.y);
	float fuel = patch_ * max(shade * ground * (1.0 - busy) * spot, outlineAt(uv, s) * (0.35 + 0.65 * spot) * (1.0 - 0.8 * eBusy(uv, s)) * (1.0 - 0.7 * smoothstep(8.0, 30.0, s.far)));
	return vec4(fuel, nearAt(s.reach), 0.0, 1.0);
}
`;

const figure = /* glsl */ `
${elementGlsl("dark")}
${airy}
${aFigure}
${parts}
vec3 vision(vec2 uv) {
	covers = COVERS_AT(uv);
	vec3 body = covers > 0.0 ? shownAt(uv) : vec3(0.0);
	vec4 air = eAshes(eRay(uv, 0.9));
	// Before the figure itself it is thin, or nobody would know the face.
	if (texture2D(uAir, uv).w > 0.0002) air = eBefore(air, eSmoke(uv) * (openAt(uv) ? 0.92 : 0.34));
	return eLaid(body, air);
}
`;
const figureFuel = /* glsl */ `
${edged}
vec4 vision(vec2 uv) {
	Seen s = seenAt(uv);
	if (s.open) return vec4(0.0, 0.0, 0.0, 1.0);
	vec3 at = s.reach + uLow;
	float patch_ = smoothstep(0.30, 0.56, vFbm(at * 5.0 - vec3(0.0, uMoment * 0.35, uMoment * 0.25)));
	float spot = smoothstep(0.30, 0.75, vNoise(at * 24.0 - vec3(0.0, uMoment * 1.0, uMoment * 0.7)));
	return vec4(max(outerAt(uv, 0.012), s.edge * 0.3) * patch_ * (0.45 + 0.75 * spot), nearAt(s.reach), 0.0, 1.0);
}
`;
export const dark: InElement = {
	whole: { manner, fuel, picture: whole },
	figure: {
		manner: manner.replace(
			"clamp(uMetre * 0.95 * sqrt(max(near, 0.0)), 0.08, 0.44)",
			"clamp(uMetre * 0.30, 0.03, 0.45)",
		),
		fuel: figureFuel,
		picture: figure,
	},
};
