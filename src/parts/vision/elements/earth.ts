import { elementGlsl } from "../../elements/glsl";
import { aFigure, airy, edged, laid, type InElement } from "./base";
import { strewn } from "./air";

/** Dust: it hardly rises, spreads to the side with what wind there is, and hangs long in the air. */
const manner = /* glsl */ `
#undef FIRE_REACH
#define FIRE_REACH(near) clamp(uMetre * 0.90 * sqrt(max(near, 0.0)), 0.08, 0.42)
#define FIRE_GOES(uv) vec3(-0.5547, 0.83205, 0.30)
#define FIRE_WHIRLS_ALONG vec2(-0.5547, 0.83205) * 0.3
#define FIRE_WHIRLS 1.7
#define FIRE_COOLS(y) (0.45 + 0.5 * y * y)
#define FIRE_POINTED 0.0
`;

const parts = /* glsl */ `
vec3 eStuff(vec3 own) {
	vec3 stone = mix(vec3(0.50, 0.44, 0.375), vec3(0.78, 0.685, 0.56), own.x);
	return mix(stone, vec3(0.42, 0.40, 0.385), step(0.62, own.z));
}
/** Stones that the earth has let go of: they hang, turn, and heave a little. */
${strewn("eStones", {
	cell: 1,
	steps: 22,
	share: 20,
	drifts: "vec3(0.0)",
	aside:
		"vec3(0.5 * (own.x - 0.5), 0.5 * (own.y - 0.5) + 0.06 * sin(uMoment * (0.5 + 0.5 * own.z) + own.x * 40.0), 0.5 * (own.z - 0.5))",
	one: "it = aStone(c, r, mix(0.05, 0.19, own.y * own.y), own, eStuff(own));",
})}
/** And crumbs of them, that rise slowly. */
${strewn("eCrumbs", {
	cell: 0.5,
	steps: 22,
	share: 24,
	drifts: "vec3(-0.05, 0.13, -0.02) * uMoment",
	one: "it = aStone(c, r, mix(0.007, 0.030, own.y * own.y), own.zxy, eStuff(own.yzx));",
})}
vec4 eDust(vec2 uv) {
	vec2 lit = eLitBillows(uv, 2.6, vec2(-0.12, 0.18));
	float much = smoothstep(0.0, 0.62, lit.x);
	return vec4(mix(vec3(0.36, 0.295, 0.235), vec3(0.86, 0.775, 0.645), lit.y), 1.0) * 0.74 * much;
}
`;

/** Round a figure they are of its own size, and more of them. */
const few = /* glsl */ `
${strewn("eBroken", {
	cell: 0.25,
	steps: 24,
	share: 13,
	drifts: "vec3(-0.02, 0.10, -0.01) * uMoment",
	one: "it = aStone(c, r, mix(0.008, 0.052, own.y * own.y * own.y), own.zxy, eStuff(own.yzx));",
})}
`;

const whole = /* glsl */ `
${elementGlsl("earth")}
${laid("earth", 6)}
${airy}
${parts}
vec3 eSky(vec3 way, vec3 own) {
	float bright = eLuma(own);
	float dust = vFbm(way * vec3(3.0, 7.0, 3.0) + vec3(uMoment * 0.020, 0.0, uMoment * 0.012));
	vec3 c = bright * mix(vec3(1.06, 0.95, 0.77), vec3(1.02, 0.97, 0.86), smoothstep(0.1, 0.8, bright));
	return mix(own, c, 0.88) * (0.66 + 0.30 * dust);
}
vec3 vision(vec2 uv) {
	covers = COVERS_AT(uv);
	Seen s = seenAt(uv);
	vec3 own = shownAt(uv), way = s.reach / s.far;
	vec3 c = eSky(way, own);
	if (!s.open) {
		Grain g = eGrainOf(s);
		vec3 there = earthLit(g, eSeeing(s, g), own, own);
		// Leaves and grass stay what they are, dry and dusty: stones as fine as that would only be a net over them.
		float bright = eLuma(own), green = smoothstep(0.02, 0.10, own.g - max(own.r, own.b));
		vec3 dry = (0.06 + 0.92 * mix(vec3(bright), own, 0.55)) * vec3(1.05, 0.965, 0.78);
		there = mix(there, dry, 0.88 * max(green, smoothstep(0.25, 0.7, s.edge) * 0.4));
		// A lamp shines through a crust that has broken over it.
		float lamp = smoothstep(0.80, 0.96, bright) * step(s.facing.y, 0.7);
		there = mix(there, own * vec3(1.0, 0.90, 0.74) * mix(0.42, 1.0, g.much.x), 0.65 * lamp);
		c = mix(there, c, eAir(uv, s));
	}
	Ray r = Ray(vec3(0.0), way, s.far);
	vec4 air = vec4(0.0);
	if (texture2D(uAir, uv).w > 0.0002) air = eDust(uv) * eShows(uv, s, 0.70);
	return eLaid(c, eBefore(eBefore(eCrumbs(r), eStones(r)), air));
}
`;
/** Dust comes off the ground, off ledges, and from where a thing stands on another. */
const fuel = /* glsl */ `
${elementGlsl("earth")}
${laid("earth", 6)}
vec4 vision(vec2 uv) {
	Seen s = seenAt(uv);
	if (s.open) return vec4(0.0, 0.0, 0.0, 1.0);
	float size;
	vec3 at = eFolded(s, size);
	float patch_ = smoothstep(0.40, 0.56, vFbm(at * 0.8 + vec3(uMoment * 0.05, uMoment * 0.02, uMoment * 0.07)));
	float spot = smoothstep(0.35, 0.72, vNoise(at * 4.5 + vec3(0.0, 0.0, uMoment * 0.5)));
	float ground = smoothstep(0.5, 0.9, s.facing.y);
	float fuel = patch_ * max(0.85 * ground * spot, outlineAt(uv, s) * (0.25 + 0.75 * spot) * (1.0 - 0.6 * smoothstep(10.0, 36.0, s.far)));
	return vec4(fuel * (1.0 - 0.9 * eBusy(uv, s)), nearAt(s.reach), 0.0, 1.0);
}
`;

const figure = /* glsl */ `
${elementGlsl("earth")}
${airy}
${aFigure}
${parts}
${few}
vec3 vision(vec2 uv) {
	covers = COVERS_AT(uv);
	vec3 body = covers > 0.0 ? shownAt(uv) : vec3(0.0);
	Ray r = eRay(uv, 1.0);
	vec4 air = vec4(0.0);
	if (texture2D(uAir, uv).w > 0.0002) air = eDust(uv) * (openAt(uv) ? 1.0 : 0.30);
	return eLaid(body, eBefore(eBroken(r), air));
}
`;
/** Of a figure: more of it the lower down. */
const figureFuel = /* glsl */ `
${edged}
vec4 vision(vec2 uv) {
	Seen s = seenAt(uv);
	if (s.open) return vec4(0.0, 0.0, 0.0, 1.0);
	vec3 at = s.reach + uLow;
	float patch_ = smoothstep(0.36, 0.60, vFbm(at * 4.0 + vec3(uMoment * 0.2, -uMoment * 0.1, uMoment * 0.2)));
	float spot = smoothstep(0.30, 0.75, vNoise(at * 22.0 + vec3(uMoment * 0.4, 0.0, uMoment * 0.5)));
	return vec4(max(outerAt(uv, 0.010), s.edge * 0.2) * patch_ * (0.30 + 0.70 * spot), nearAt(s.reach), 0.0, 1.0);
}
`;
export const earth: InElement = {
	whole: { manner, fuel, picture: whole },
	figure: {
		manner: manner.replace(
			"clamp(uMetre * 0.90 * sqrt(max(near, 0.0)), 0.08, 0.42)",
			"clamp(uMetre * 0.26, 0.03, 0.45)",
		),
		fuel: figureFuel,
		picture: figure,
	},
};
