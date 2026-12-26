import { fireColour } from "../vision/fire";

/**
 * Fire that has taken hold of a thing: it is charred, embers glow in its cracks and over what was pale, and low flames
 * lick up it. (The high ones round a whole picture are worked out as moving air, ../vision/fire.ts.)
 */
export const flameGlsl = /* glsl */ `
${fireColour}
Grain flameGrain(Place p) {
	float high = dot(p.at, p.up);
	vec4 wide = vNoised(p.at * 1.7 + 3.0);
	// Cracks, along which it is still hot: where two noises are alike.
	float crack = pow(1.0 - abs(vFbm(p.at * 3.4 + wide.yzw * 0.25) * 2.0 - 1.0), 7.0);
	float breath = vFbm(p.at * 1.1 + vec3(0.0, 0.0, p.time * 0.22));
	// Flames are longer than wide, and torn from below.
	vec3 q = (p.at - p.up * high * 0.62) * 2.6 - p.up * p.time * 1.5;
	vec4 torn = vNoised(q * 0.7 + 11.0);
	float lick = vFbm(q + torn.yzw * 0.35);
	Grain g;
	g.slope = 0.25 * wide.yzw;
	g.much = vec3(crack * smoothstep(0.30, 0.62, breath), smoothstep(0.50, 0.74, lick), breath);
	return g;
}
vec3 flameLit(Grain g, Seeing s, vec3 own, vec3 through) {
	float nv = clamp(dot(s.facing, s.eye), 0.0, 1.0);
	float bright = eLuma(own);
	vec3 light = vec3(1.0, 0.26, 0.05) * (0.006 + pow(bright, 1.3) * (0.10 + 0.75 * g.much.z)) * eRelief(s);
	light += vSoot(0.30 + 0.42 * g.much.x) * 0.55 * g.much.x;
	light += vSoot(0.22 + 0.62 * g.much.y) * g.much.y * (0.16 + 0.5 * pow(1.0 - nv, 1.5));
	light += vec3(1.0, 0.34, 0.07) * (0.55 * pow(1.0 - nv, 2.6) + 0.16 * s.edge);
	return min(vExposed(light), 0.97);
}
`;
