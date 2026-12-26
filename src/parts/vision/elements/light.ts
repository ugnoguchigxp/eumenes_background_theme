import { elementGlsl } from "../../elements/glsl";
import { aFigure, airy, edged, laid, sized, type InElement } from "./base";
import { strewn } from "./air";

/** Slow and even: it rises off the things as if it had no weight, and hardly whirls. */
const manner = /* glsl */ `
#undef FIRE_REACH
#define FIRE_REACH(near) clamp(uMetre * 0.75 * sqrt(max(near, 0.0)), 0.06, 0.40)
#define FIRE_GOES(uv) vec3(0.0, 1.0, 0.42)
#define FIRE_WHIRLS 0.7
#define FIRE_COOLS(y) (0.55 + 0.6 * y * y)
#define FIRE_POINTED 0.7
`;

/**
 * From where it falls: from above, aslant, always from the same side of the world. It goes a half and a quarter of a
 * metre aside with every metre down, so that it comes out the same where the air begins again (AIR_TURN, ../fire.ts).
 */
const parts = /* glsl */ `
const vec3 E_SUN = vec3(0.43644, 0.87287, 0.21822);
/** How much of it comes through over a place: whatever lies one behind the other towards it is as light. */
float eVeil(vec3 p) {
	vec2 on = abs(mod(p.xz - p.y * vec2(0.5, 0.25), 512.0) - 256.0);
	return smoothstep(0.56, 0.68, 0.72 * vNoise(vec3(on * 0.85, uMoment * 0.07)) + 0.28 * vNoise(vec3(on * 2.9, 9.0 + uMoment * 0.11)));
}
/**
 * Shafts of it that stand in the air, where a veil high over all of it is thin. Looked at so many times on the way to
 * the thing, from a place that differs from pixel to pixel.
 */
float eShafts(Ray r, float wide) {
	float end = min(r.far, wide), sum = 0.0;
	// (Interleaved gradient noise: Jimenez 2014.)
	float first = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
	vec3 o = uAired + r.from;
	for (int i = 0; i < 12; i++) {
		float t = (float(i) + first) / 12.0;
		vec3 p = o + r.way * (end * t);
		sum += eVeil(p);
	}
	return sum / 12.0 * smoothstep(0.0, 0.35 * wide, end);
}
${strewn("eMotes", {
	cell: 0.5,
	steps: 22,
	share: 30,
	drifts: "vec3(0.05, 0.16, 0.03) * uMoment",
	aside: "0.34 * sin(uMoment * (0.25 + 0.4 * own) + own.yzx * 40.0)",
	one: "it = aMote(c, r, mix(0.0035, 0.0105, own.x * own.x), vec3(1.0, 0.90, 0.66)) * (0.55 + 0.45 * sin(uMoment * (0.6 + own.y) + own.z * 40.0));",
})}
/** What rises off the things: threads of light, that hide nothing. */
float eThreadOf(vec2 uv, vec4 there, float tall) {
	vec2 at = uv * vec2(uAspect, 1.0) / tall - vec2(0.0, uMoment * 0.42);
	float bend_ = vNoise(vec3(at * vec2(2.2, 1.3), uMoment * 0.2)) - 0.5;
	float fine = 1.0 - abs(2.0 * vNoise(vec3((at.x + bend_ * 0.5) * 12.0, at.y * 0.6, uMoment * 0.25)) - 1.0);
	return smoothstep(0.02, 0.8, there.r) * (0.10 + 0.90 * pow(fine, 8.0));
}
${sized("eThread", "float")}
vec4 eThreads(vec2 uv) {
	return vec4(vec3(1.0, 0.89, 0.68) * eThread(uv), 0.0);
}
`;

/** Round a figure they are nearer to each other. */
const few = /* glsl */ `
${strewn("eSwarm", {
	cell: 0.25,
	steps: 24,
	share: 26,
	drifts: "vec3(0.02, 0.13, 0.01) * uMoment",
	aside: "0.34 * sin(uMoment * (0.25 + 0.4 * own) + own.yzx * 40.0)",
	one: "it = aMote(c, r, mix(0.0030, 0.0095, own.x * own.x), vec3(1.0, 0.91, 0.70)) * (0.60 + 0.40 * sin(uMoment * (0.6 + own.y) + own.z * 40.0));",
})}
`;

const whole = /* glsl */ `
${elementGlsl("light")}
${laid("light", 4)}
${airy}
${parts}
vec3 eSky(vec3 way, vec3 own) {
	// Of a night it stays the darkest there is, so that stars still show in it.
	float bright = eLuma(own), to = max(dot(way, E_SUN), 0.0);
	vec3 c = mix(vec3(0.07, 0.062, 0.070), vec3(0.47, 0.43, 0.395), smoothstep(0.0, 0.45, bright));
	c = mix(c, vec3(0.90, 0.855, 0.77), smoothstep(0.42, 1.0, bright));
	c *= clamp(1.0 + 0.7 * (own - bright) / max(bright, 0.25), 0.7, 1.35);
	return c + vec3(1.0, 0.88, 0.62) * (0.30 * pow(to, 5.0) + 0.45 * pow(to, 60.0));
}
vec3 vision(vec2 uv) {
	covers = COVERS_AT(uv);
	Seen s = seenAt(uv);
	vec3 own = shownAt(uv), way = s.reach / s.far;
	vec3 c = eSky(way, own);
	if (!s.open) {
		Grain g = eGrainOf(s);
		vec3 there = lightLit(g, eSeeing(s, g), own, own);
		// Where a shaft comes down on something, that is light.
		float falls = eVeil(uAired + s.reach) * smoothstep(0.05, 0.5, dot(s.facing, E_SUN)) * (1.0 - smoothstep(14.0, 40.0, s.far));
		if (covers >= 1.0) there = mix(there * 0.80, there * 1.25 + vec3(0.28, 0.255, 0.205) * (0.25 + eLuma(own)), falls);
		// (It is told from the dark between.)
		c = mix(0.84 * there, c, eAir(uv, s));
	}
	Ray r = Ray(vec3(0.0), way, s.far);
	float shafts = covers < 1.0 ? 0.0 : eShafts(r, 11.0);
	// (Before a bright sky there is little left to add.)
	c += (1.0 - (s.open ? 0.88 : 0.62) * min(c, vec3(1.0))) * vec3(1.0, 0.92, 0.77) * 0.90 * shafts / (0.42 + shafts);
	vec4 air = eMotes(r);
	if (texture2D(uAir, uv).w > 0.0002) air += eThreads(uv) * eShows(uv, s, 0.70) * 0.55;
	return eLaid(c, air);
}
`;
/** It leaves the rims of things, and whatever is light itself. */
const fuel = /* glsl */ `
${elementGlsl("light")}
${laid("light", 4)}
vec4 vision(vec2 uv) {
	Seen s = seenAt(uv);
	if (s.open) return vec4(0.0, 0.0, 0.0, 1.0);
	float size;
	vec3 at = eFolded(s, size);
	float patch_ = smoothstep(0.40, 0.60, vFbm(at * 0.9 + vec3(0.0, uMoment * 0.04, uMoment * 0.06)));
	float spot = smoothstep(0.35, 0.7, vNoise(at * 6.0 + vec3(0.0, 0.0, uMoment * 0.4)));
	float lamp = smoothstep(0.80, 0.97, lightAt(uv));
	float fuel = max(patch_ * outlineAt(uv, s) * (0.25 + 0.75 * spot) * (1.0 - smoothstep(8.0, 60.0, s.far)), 0.5 * lamp * spot * patch_);
	return vec4(fuel * (1.0 - 0.85 * eBusy(uv, s)), nearAt(s.reach), 0.0, 1.0);
}
`;

const figure = /* glsl */ `
${elementGlsl("light")}
${airy}
${aFigure}
${parts}
${few}
vec3 vision(vec2 uv) {
	covers = COVERS_AT(uv);
	vec3 body = covers > 0.0 ? shownAt(uv) : vec3(0.0);
	Ray r = eRay(uv, 0.9);
	bool open = openAt(uv);
	// It is light itself: brightest where one looks along its rim, and round it the air is lit.
	if (!open) {
		Seen s = seenAt(uv);
		float rim = pow(1.0 - clamp(dot(s.facing, -r.way), 0.0, 1.0), 2.4);
		body += (1.0 - 0.6 * body) * vec3(1.0, 0.90, 0.70) * (0.60 * rim + 0.10) * covers;
	}
	float halo = 0.0;
	for (int i = 0; i < 12; i++) {
		float a = float(i) * 2.3999632, out_ = sqrt((float(i) + 0.5) / 12.0);
		halo += openAt(uv + vec2(cos(a) * uTexel.x / uTexel.y, sin(a)) * out_ * 0.055 * uMetre) ? 0.0 : (1.0 - 0.6 * out_) / 7.2;
	}
	vec4 air = eSwarm(r);
	vec4 there = texture2D(uAir, uv);
	air.rgb += vec3(1.0, 0.86, 0.62) * (open ? 0.42 * halo * halo : 0.0);
	if (there.w > 0.0002) air += (eThreads(uv) * 0.9 + vec4(1.0, 0.86, 0.62, 0.0) * 0.40 * smoothstep(0.0, 0.7, there.w)) * (open ? 1.0 : 0.22);
	return eLaid(body, air);
}
`;
const figureFuel = /* glsl */ `
${edged}
vec4 vision(vec2 uv) {
	Seen s = seenAt(uv);
	if (s.open) return vec4(0.0, 0.0, 0.0, 1.0);
	vec3 at = s.reach + uLow;
	float patch_ = 0.35 + 0.65 * smoothstep(0.30, 0.60, vFbm(at * 5.0 - vec3(0.0, uMoment * 0.25, uMoment * 0.15)));
	float spot = smoothstep(0.25, 0.75, vNoise(at * 30.0 - vec3(0.0, uMoment * 0.5, uMoment * 0.4)));
	return vec4(max(outerAt(uv, 0.010), s.edge * 0.15) * patch_ * (0.35 + 0.65 * spot), nearAt(s.reach), 0.0, 1.0);
}
`;
export const light: InElement = {
	whole: { manner, fuel, picture: whole },
	figure: {
		manner: manner.replace(
			"clamp(uMetre * 0.75 * sqrt(max(near, 0.0)), 0.06, 0.40)",
			"clamp(uMetre * 0.26, 0.03, 0.45)",
		),
		fuel: figureFuel,
		picture: figure,
	},
};
