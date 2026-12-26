import { elementGlsl } from "../../elements/glsl";
import { aFigure, airy, edged, laid, sized, type InElement } from "./base";
import { strewn } from "./air";

/** Whatever it carries off goes across the picture as the wind goes there, and thins slowly. */
const manner = /* glsl */ `
#undef FIRE_REACH
#define FIRE_REACH(near) clamp(uMetre * 0.80 * sqrt(max(near, 0.0)), 0.07, 0.42)
#define FIRE_GOES(uv) blowsOver(uv)
#define FIRE_WHIRLS_ALONG vec2(0.0)
#define FIRE_WHIRLS 1.25
#define FIRE_COOLS(y) 0.80
#define FIRE_POINTED 0.0
`;

/** Leaves and petals, that swing as they fly, and the fine dust between them. */
const carried = /* glsl */ `
const vec3 E_BLOWS = vec3(-0.93073, 0.09307, -0.35368);
vec3 eBlown() {
	return E_BLOWS * (uMoment * 2.1 + 0.55 * sin(uMoment * 0.8));
}
${strewn("eLeaves", {
	cell: 0.5,
	steps: 30,
	share: 15,
	drifts: "eBlown()",
	aside:
		"vec3(0.26 * sin(uMoment * (0.7 + own.x) + own.y * 40.0), 0.32 * sin(uMoment * (0.9 + 0.9 * own.y) + own.x * 40.0), 0.26 * cos(uMoment * (0.7 + own.x) + own.y * 40.0))",
	one: /* glsl */ `
	vec3 leaf = mix(vec3(0.50, 0.59, 0.38), vec3(0.72, 0.66, 0.42), smoothstep(0.35, 0.8, own.y));
	leaf = mix(leaf, vec3(0.90, 0.79, 0.80), step(0.62, own.z));
	it = aLeaf(c, r, mix(0.030, 0.068, own.x), own, leaf);
`,
})}
${strewn("eDust", {
	cell: 0.5,
	steps: 16,
	share: 45,
	drifts: "eBlown() * 1.35",
	one: "it = aStreak(c, r, 0.0022, E_BLOWS * 0.09, vec3(0.80, 0.86, 0.82)) * 0.55;",
})}
/** What the wind has torn off the things: a pale haze in strands, a noise that is drawn out along it. */
vec2 eTornOf(vec2 uv, vec4 there, float tall) {
	float strands = 0.0, d = 0.0;
	vec3 goes = blowsOver(uv);
	vec2 at = uv * vec2(uAspect, 1.0) / tall;
	// It goes by: two of these, each carried on for a while, by turns.
	for (int k = 0; k < 2; k++) {
		float turn = fract(uMoment * 0.45 + 0.5 * float(k)), share = 1.0 - abs(2.0 * turn - 1.0), sum = 0.0;
		for (int i = 0; i < 9; i++) {
			vec2 q = at - goes.xy * (float(i) * 0.050 + turn * 2.4 * goes.z);
			sum += vNoise(vec3(q * 11.0, 3.0 * float(k) + floor(uMoment * 0.45 + 0.5 * float(k)) * 5.0));
		}
		strands += share * sum / 9.0;
	}
	// It has no shores: what is thick there is smoothed out, the most along the wind.
	for (int i = 0; i < 8; i++) {
		float a = float(i) * 2.3999632, out_ = sqrt((float(i) + 0.5) / 8.0) * tall;
		vec2 off = goes.xy * cos(a) * out_ * 0.24 + vec2(-goes.y, goes.x) * sin(a) * out_ * 0.11;
		d += texture2D(uHeat, uv + off / vec2(uAspect, 1.0)).r / 8.0;
	}
	return vec2(smoothstep(0.004, 0.10, there.r) * smoothstep(0.02, 0.50, d) * smoothstep(0.36, 0.64, strands + 0.12 * d), smoothstep(0.42, 0.64, strands));
}
${sized("eTorn", "vec2")}
vec4 eHaze(vec2 uv) {
	vec2 torn = eTorn(uv);
	return vec4(mix(vec3(0.66, 0.76, 0.73), vec3(0.95, 0.985, 0.965), torn.y), 1.0) * 0.58 * torn.x;
}
`;

/** Round a figure they are smaller, and more of them. */
const few = /* glsl */ `
${strewn("eLittle", {
	cell: 0.25,
	steps: 26,
	share: 17,
	drifts: "eBlown() * 0.45",
	aside:
		"0.15 * vec3(sin(uMoment * (0.9 + own.x) + own.y * 40.0), sin(uMoment * (1.1 + 0.9 * own.y) + own.x * 40.0), cos(uMoment * (0.9 + own.x) + own.y * 40.0))",
	one: /* glsl */ `
	vec3 leaf = mix(vec3(0.50, 0.59, 0.38), vec3(0.72, 0.66, 0.42), smoothstep(0.35, 0.8, own.y));
	leaf = mix(leaf, vec3(0.90, 0.79, 0.80), step(0.55, own.z));
	it = aLeaf(c, r, mix(0.014, 0.030, own.x), own, leaf);
`,
})}
`;

const whole = /* glsl */ `
${elementGlsl("wind")}
${laid("wind", 4)}
${airy}
${carried}
vec3 vision(vec2 uv) {
	covers = COVERS_AT(uv);
	Seen s = seenAt(uv);
	vec3 way = s.reach / s.far, own = shownAt(uv);
	vec4 whirl = vNoised(way * min(s.far, 12.0) * 0.16 + vec3(uMoment * -0.10, 0.0, uMoment * -0.05));
	// All of it is drawn out a little to leeward: a line integral convolution (Cabral and Leedom 1993) of the picture.
	vec3 goes = blowsOver(uv);
	vec2 along = goes.xy * goes.z + 0.25 * (whirl.yz);
	// Leaves and grass bend before it, and swing back.
	float sways = s.open ? 0.0 : smoothstep(0.0, 0.25, s.edge) + smoothstep(0.02, 0.08, own.g - max(own.r, own.b));
	vec2 swing = goes.xy * goes.z * uMetre * nearAt(s.reach) * 0.075 * min(sways, 1.0) * (whirl.x + 0.6 * sin(uMoment * 2.3 + dot(s.reach + uLow, vec3(0.9, 0.4, 0.7))) - 0.3);
	uv -= eOnPicture(swing);
	float reach = (0.008 + 0.034 * smoothstep(0.40, 0.75, whirl.x)) * uPixels * uTexel.y * 900.0;
	vec3 sum = shownAt(uv);
	own = sum;
	float all_ = 1.0, first = vHash(gl_FragCoord.xy) * 0.10;
	for (int i = 1; i <= 10; i++) {
		float t = (float(i) + first) / 10.0;
		vec2 q = uv - eOnPicture(along * reach * t);
		if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) break;
		float weight = (1.0 - t) * (0.6 + 0.4 * cos(6.2831853 * (t * 1.5 - uMoment * 0.9 - whirl.x * 3.0)));
		sum += shownAt(q) * weight;
		all_ += weight;
	}
	vec3 drawn = sum / all_, c;
	if (s.open) {
		float bright = eLuma(drawn);
		c = mix(vec3(bright), drawn, 0.72) * vec3(0.93, 1.0, 0.975) + 0.02;
	} else {
		Grain g = eGrainOf(s);
		c = windLit(g, eSeeing(s, g), own, drawn);
		c = mix(c, 0.10 + 0.84 * mix(vec3(eLuma(drawn)), drawn, 0.6), eAir(uv, s));
	}
	Ray r = Ray(vec3(0.0), way, s.far);
	vec4 air = eBefore(eLeaves(r), eDust(r));
	if (texture2D(uAir, uv).w > 0.0002) air = eBefore(air, eHaze(uv) * eShows(uv, s, 0.70));
	return eLaid(c, air);
}
`;
/** What the wind takes: the rims of things, in gusts that go over them. */
const fuel = /* glsl */ `
${elementGlsl("wind")}
${laid("wind", 4)}
vec4 vision(vec2 uv) {
	Seen s = seenAt(uv);
	if (s.open) return vec4(0.0, 0.0, 0.0, 1.0);
	float size;
	vec3 at = eFolded(s, size);
	float gust = smoothstep(0.42, 0.62, vFbm(at * 0.7 - eBlows(E_UP) * uMoment * 0.6));
	float spot = smoothstep(0.35, 0.72, vNoise(at * 5.0 + vec3(0.0, 0.0, uMoment * 0.9)));
	float fuel = gust * (outlineAt(uv, s) * (0.30 + 0.70 * spot) + 0.22 * spot * smoothstep(0.62, 0.8, vNoise(at * 2.0 + uMoment * 0.2)));
	return vec4(min(fuel, 1.0) * (1.0 - 0.82 * eBusy(uv, s)), nearAt(s.reach), 0.0, 1.0);
}
`;

const figure = /* glsl */ `
${elementGlsl("wind")}
${airy}
${aFigure}
${carried}
${few}
vec3 vision(vec2 uv) {
	covers = COVERS_AT(uv);
	vec3 body = covers > 0.0 ? shownAt(uv) : vec3(0.0);
	Ray r = eRay(uv, 1.0);
	vec4 air = eBefore(eLittle(r), eDust(r));
	if (texture2D(uAir, uv).w > 0.0002) air = eBefore(air, eHaze(uv) * (openAt(uv) ? 1.0 : 0.30));
	return eLaid(body, air);
}
`;
/** Of a figure: its outline, in gusts that go up it. */
const figureFuel = /* glsl */ `
${edged}
vec4 vision(vec2 uv) {
	Seen s = seenAt(uv);
	if (s.open) return vec4(0.0, 0.0, 0.0, 1.0);
	vec3 at = s.reach + uLow;
	float gust = smoothstep(0.34, 0.60, vFbm(at * 4.0 + vec3(uMoment * 1.1, -uMoment * 0.2, uMoment * 0.4)));
	float spot = smoothstep(0.30, 0.75, vNoise(at * 26.0 + vec3(uMoment * 1.5, 0.0, uMoment * 0.8)));
	return vec4(max(outerAt(uv, 0.010), s.edge * 0.2) * gust * (0.35 + 0.65 * spot), nearAt(s.reach), 0.0, 1.0);
}
`;
export const wind: InElement = {
	whole: { manner, fuel, picture: whole },
	figure: {
		manner: manner.replace(
			"clamp(uMetre * 0.80 * sqrt(max(near, 0.0)), 0.07, 0.42)",
			"clamp(uMetre * 0.34, 0.03, 0.5)",
		),
		fuel: figureFuel,
		picture: figure,
	},
};
