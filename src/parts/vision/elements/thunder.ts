import { elementGlsl } from "../../elements/glsl";
import { aFigure, airy, edged, laid, sized, type InElement } from "./base";
import { strewn } from "./air";

/** No matter goes through the air here: the steps of ../fire.ts only tell how far round a thing it is charged. */
const manner = /* glsl */ `
#undef FIRE_REACH
#define FIRE_REACH(near) clamp(uMetre * 0.60 * sqrt(max(near, 0.0)), 0.05, 0.32)
#define FIRE_GOES(uv) vec3(0.0, 1.0, 0.30)
#define FIRE_WHIRLS 2.2
#define FIRE_COOLS(y) 0.95
#define FIRE_POINTED 0.0
`;

const parts = /* glsl */ `
/** Arcs that leap through the charged air round a thing: x the line itself, y the light round it. */
vec2 eArcsOf(vec2 uv, vec4 there, float tall) {
	vec2 at = uv * vec2(uAspect, 1.0) / tall, sum = vec2(0.0);
	float px = uTexel.y / tall;
	for (int i = 0; i < 2; i++) {
		float k = i == 0 ? 1.25 : 2.9;
		vec3 q = vec3(at * k, uMoment * 1.15 + float(i) * 13.0);
		vec4 wide = vNoised(q);
		float rag = vNoise(vec3(at * k * 3.3, uMoment * 1.9 + 3.0)), fine = vNoise(vec3(at * k * 8.7, uMoment * 2.6 + 7.0));
		float v = fract(dot(q.xy, i == 0 ? vec2(0.95, 0.35) : vec2(-0.85, 0.45)) + wide.x + 0.30 * (rag - 0.5) + 0.13 * (fine - 0.5)) - 0.5;
		float off = abs(v) / (max(length(wide.yz), 1.0) * k);
		float gate = smoothstep(0.42, 0.56, vNoise(vec3(at * k * 0.55 + 4.0, uMoment * 0.9 + float(i) * 5.0)));
		float thick = max(0.0045, px * 0.8);
		sum = max(sum, gate * vec2(1.0 - smoothstep(thick * 0.5, thick * 0.5 + max(thick, px), off), 0.50 * exp(-off * 32.0)));
	}
	return sum * smoothstep(0.02, 0.30, there.r);
}
${sized("eArcs", "vec2")}
${strewn("eSparks", {
	cell: 0.5,
	steps: 16,
	share: 26,
	drifts: "vec3(0.10, -0.75, 0.05) * uMoment",
	aside: "0.34 * sin(uMoment * (0.6 + 0.9 * own) + own.yzx * 40.0)",
	one: "it = aMote(c, r, mix(0.0028, 0.0060, own.x), vec3(0.80, 0.84, 1.0)) * pow(0.5 + 0.5 * sin(uMoment * (1.2 + 1.2 * own.y) + own.z * 40.0), 3.0);",
})}
`;

/**
 * Bolts that come down out of the clouds. One to a square of the ground at the most, each in its own time: it is there at
 * once and goes slowly, so that all of them together do not flicker.
 */
const bolts = /* glsl */ `
// (So wide that a whole number of them goes into the way after which the air begins again: AIR_TURN, ../fire.ts.)
const float E_FIELD = 32.0;
/** One of them: where it stands before the eye, how bright it is now, and what it is told from. */
struct Bolt {
	vec2 at;
	float now;
	float own;
};
Bolt eBolt(int i) {
	vec2 cell = floor(uAired.xz / E_FIELD) + vec2(i % 3, i / 3) - 1.0;
	vec2 lot = mod(cell, 64.0);
	float own = vHash(lot + 3.0), turn = uMoment / 6.5 + own, one = vHash(lot + floor(turn) * 7.0 + 11.0);
	float since = fract(turn) * 6.5;
	Bolt b;
	b.at = (cell + 0.12 + 0.76 * vec2(one, fract(one * 57.0))) * E_FIELD - uAired.xz;
	b.now = smoothstep(0.0, 0.07, since) * exp(-since * 2.1) * (1.0 - smoothstep(1.2, 1.9, since)) * smoothstep(3.0, 5.0, length(b.at));
	b.own = one * 91.0;
	return b;
}
/** How far aside it is at a height, and how it leans there. */
float eJag(float y, float own, float wild) {
	return wild * (2.6 * (vNoise(vec3(y * 0.16, own, 1.0)) - 0.5) + 1.15 * (vNoise(vec3(y * 0.62, own, 5.0)) - 0.5)
		+ 0.46 * (vNoise(vec3(y * 2.1, own, 9.0)) - 0.5) + 0.17 * (vNoise(vec3(y * 6.3, own, 13.0)) - 0.5));
}
vec2 eLineAt(float x, float y, float own, float wild, float thick) {
	float here = eJag(y, own, wild), lean = (eJag(y + 0.05, own, wild) - here) * 20.0;
	float off = abs(x - here) * inversesqrt(1.0 + lean * lean);
	return vec2(1.0 - smoothstep(thick * 0.5, thick * 1.3, off), exp(-off * 1.5) * 0.55 + exp(-off * 9.0) * 0.45);
}
/** All of them along a ray; and in z how much light they throw on a place that looks that way. */
vec3 eBolts(Ray r, vec3 facing) {
	vec3 sum = vec3(0.0);
	vec3 at = r.way * r.far;
	for (int i = 0; i < 9; i++) {
		Bolt b = eBolt(i);
		if (b.now < 0.01) continue;
		float away = length(b.at);
		vec2 to = b.at / away;
		// (Its light on the things: by how far off it stands, and how they are turned to it.)
		vec2 from = b.at - at.xz;
		float near_ = length(from);
		sum.z += b.now * (0.35 + 0.65 * max(dot(facing, vec3(from.x, 0.6 * near_ + 1.0, from.y) / (near_ * 1.17 + 1.0)), 0.0)) / (1.0 + 0.010 * near_ * near_);
		float along = dot(r.way.xz, to);
		if (along < 0.02) continue;
		float t = away / along;
		if (t > r.far) continue;
		float x = dot(r.way.xz * t, vec2(-to.y, to.x)), y = r.way.y * t;
		if (abs(x) > 14.0) continue;
		float thick = max(0.035, aPixel(t) * 1.1);
		vec2 line = eLineAt(x, y, b.own, 1.0, thick);
		for (int k = 0; k < 3; k++) {
			// A branch leaves it at some height, goes aside, and ends in the air.
			float o = b.own + float(k) * 7.7, high = 1.5 + 15.0 * vHash(vec2(o, 1.0)), long_ = 3.0 + 6.0 * vHash(vec2(o, 2.0));
			float down = high - y;
			if (down < 0.0 || down > long_) continue;
			float side = (vHash(vec2(o, 3.0)) < 0.5 ? -1.0 : 1.0) * (0.45 + 0.7 * vHash(vec2(o, 4.0)));
			float left = 1.0 - down / long_;
			line = max(line, 0.85 * left * eLineAt(x - side * down - eJag(high, b.own, 1.0) + eJag(high, o, 0.45), y, o, 0.45, thick * (0.35 + 0.5 * left)));
		}
		sum.xy = max(sum.xy, b.now * line);
	}
	return sum;
}
`;

const whole = /* glsl */ `
${elementGlsl("thunder")}
${laid("thunder", 4)}
${airy}
${parts}
${bolts}
vec3 eSky(vec3 way, vec3 own, float lit) {
	vec3 q = way * vec3(2.0, 4.6, 2.0) + vec3(uMoment * 0.050, 0.0, uMoment * 0.030);
	vec4 bend_ = vNoised(q);
	float cloud = vFbm(q * 1.5 + bend_.yzw * 0.7), over = vFbm(q * 1.5 + bend_.yzw * 0.7 + vec3(-0.10, -0.30, 0.10));
	float bright = eLuma(own);
	float form = clamp(0.5 + 2.6 * (cloud - over), 0.0, 1.0);
	vec3 c = mix(vec3(0.030, 0.034, 0.048), vec3(0.24, 0.265, 0.33), form * (0.30 + 0.70 * bright));
	// The bolts light the clouds from within.
	return c + vec3(0.36, 0.39, 0.54) * lit * smoothstep(0.38, 0.7, cloud);
}
vec3 vision(vec2 uv) {
	covers = COVERS_AT(uv);
	Seen s = seenAt(uv);
	vec3 own = shownAt(uv), way = s.reach / s.far;
	Ray r = Ray(vec3(0.0), way, s.far);
	vec3 bolt = covers < 1.0 ? vec3(0.0) : eBolts(r, s.open ? vec3(0.0, 1.0, 0.0) : s.facing);
	vec3 c;
	if (s.open) c = eSky(way, own, min(bolt.y + 0.10 * bolt.z, 1.0));
	else {
		Grain g = eGrainOf(s);
		// (It creeps over what stands near; far off it would only be a net.)
		g.much.xy *= 1.0 - smoothstep(18.0, 60.0, s.far);
		c = thunderLit(g, eSeeing(s, g), own, own);
		c += vec3(0.56, 0.61, 0.80) * (0.10 + 0.90 * eLuma(own)) * min(bolt.z, 1.0) * 0.80;
		c = mix(c, eSky(way, own, 0.0), eAir(uv, s));
	}
	vec4 air = vec4(thunderGlow(vec2(bolt.x * 1.15, bolt.y * 0.95)), 0.0);
	float near_ = texture2D(uAir, uv).w;
	if (near_ > 0.0002) {
		float shows = eShows(uv, s, 0.70);
		air.rgb += (thunderGlow(eArcs(uv)) + vec3(0.17, 0.19, 0.34) * smoothstep(0.0, 0.6, near_) * 0.5) * shows;
		air += eSparks(r) * smoothstep(0.002, 0.05, near_);
	}
	return eLaid(c, air);
}
`;
/** Charged is what stands out: rims and corners, in patches that wander. */
const fuel = /* glsl */ `
${elementGlsl("thunder")}
${laid("thunder", 4)}
vec4 vision(vec2 uv) {
	Seen s = seenAt(uv);
	if (s.open) return vec4(0.0, 0.0, 0.0, 1.0);
	float size;
	vec3 at = eFolded(s, size);
	float patch_ = smoothstep(0.44, 0.58, vFbm(at * 1.0 + vec3(0.0, uMoment * 0.12, uMoment * 0.22)));
	return vec4(patch_ * outlineAt(uv, s) * (1.0 - 0.6 * eBusy(uv, s)) * (1.0 - smoothstep(8.0, 60.0, s.far)), nearAt(s.reach), 0.0, 1.0);
}
`;

const figure = /* glsl */ `
${elementGlsl("thunder")}
${airy}
${aFigure}
${parts}
vec3 vision(vec2 uv) {
	covers = COVERS_AT(uv);
	vec3 body = covers > 0.0 ? shownAt(uv) : vec3(0.0);
	float near_ = texture2D(uAir, uv).w;
	if (near_ < 0.0002) return body;
	float before = openAt(uv) ? 1.0 : 0.35;
	vec4 air = vec4((thunderGlow(eArcs(uv)) + vec3(0.20, 0.22, 0.38) * smoothstep(0.0, 0.7, near_)) * before, 0.0);
	return eLaid(body, air + eSparks(eRay(uv, 0.7)) * smoothstep(0.001, 0.04, near_));
}
`;
const figureFuel = /* glsl */ `
${edged}
vec4 vision(vec2 uv) {
	Seen s = seenAt(uv);
	if (s.open) return vec4(0.0, 0.0, 0.0, 1.0);
	vec3 at = s.reach + uLow;
	float patch_ = smoothstep(0.34, 0.58, vFbm(at * 5.0 + vec3(0.0, uMoment * 0.5, uMoment * 0.4)));
	return vec4(max(outerAt(uv, 0.012), s.edge * 0.25) * patch_, nearAt(s.reach), 0.0, 1.0);
}
`;
export const thunder: InElement = {
	whole: { manner, fuel, picture: whole },
	figure: {
		manner: manner.replace(
			"clamp(uMetre * 0.60 * sqrt(max(near, 0.0)), 0.05, 0.32)",
			"clamp(uMetre * 0.24, 0.03, 0.45)",
		),
		fuel: figureFuel,
		picture: figure,
	},
};
