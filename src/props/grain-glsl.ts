/**
 * What furniture is of, as it is seen from a seat before a stage: the grain of wood, the veins of marble, the gleam of
 * metal and of glass. In flat tones with an edge, as all that is painted there (./cel.ts); what is finer than a pixel
 * fades away. Places are metres from the middle of the thing.
 */
import type { Look } from "../parts/household/kinds";

/** The ways of drawing them, and the stuffs of a household that are drawn so. */
const grains = [
	"wood",
	"woodUp",
	"woodIn",
	"marble",
	"granite",
	"clay",
	"cloth",
	"glass",
	"metal",
] as const;
export type Grain = (typeof grains)[number];
const cloths: readonly (Look | undefined)[] = [
	"weave",
	"linen",
	"nap",
	"felt",
	"fabric",
];
export const grainOf = (look: Look | undefined, metal?: boolean) =>
	metal
		? "metal"
		: cloths.includes(look)
			? "cloth"
			: grains.find((it) => it === look);

const noise = /* glsl */ `
varying vec3 celOn;
varying float celPiece;
float celHash(vec3 p) {
	p = fract(p * vec3(0.1031, 0.1030, 0.0973));
	p += dot(p, p.yzx + 33.33);
	return fract((p.x + p.y) * p.z);
}
float celNoise(vec3 p) {
	vec3 i = floor(p);
	vec3 f = p - i;
	f = f * f * (3.0 - 2.0 * f);
	vec4 low = vec4(celHash(i), celHash(i + vec3(1, 0, 0)), celHash(i + vec3(0, 1, 0)), celHash(i + vec3(1, 1, 0)));
	i.z += 1.0;
	vec4 high = vec4(celHash(i), celHash(i + vec3(1, 0, 0)), celHash(i + vec3(0, 1, 0)), celHash(i + vec3(1, 1, 0)));
	vec4 on = mix(low, high, f.z);
	return mix(mix(on.x, on.y, f.x), mix(on.z, on.w, f.x), f.y);
}
/** How much is to be seen of what comes again after so many metres. */
float celSeen(float size) {
	vec3 wide = max(abs(dFdx(celOn)), abs(dFdy(celOn)));
	return 1.0 - smoothstep(0.25, 0.7, max(wide.x, max(wide.y, wide.z)) / size);
}
/** Which side of the thing this is. */
vec3 celFace() {
	return normalize(cross(dFdx(celOn), dFdy(celOn)));
}`;
/** Wood whose grain runs along x: long rings, some of them darker, and a tone that changes slowly. Its ends are as if they had been boarded over. */
const wood = (along: string) => /* glsl */ `
	vec3 at = celOn.${along};
	at = (abs(celFace().${along}.x) > 0.8 ? at.zxy : at) + celPiece * vec3(3.7, 1.9, 2.3);
	at.yz += (celNoise(at * vec3(1.3, 4.0, 4.0)) - 0.5) * 0.07;
	float rings = celNoise(at * vec3(0.55, 11.0, 11.0)) * 5.0 + celNoise(at * vec3(1.3, 45.0, 45.0)) * 0.5;
	float off = abs(fract(rings) - 0.5) * 2.0;
	float soft = fwidth(rings) * 1.6 + 0.05;
	float line = smoothstep(0.76 - soft, 0.76 + soft, off) * celSeen(0.034);
	float broad = smoothstep(0.44, 0.54, celNoise(at * vec3(0.8, 8.0, 8.0)));
	diffuseColor.rgb *= 1.05 - 0.18 * line - 0.1 * broad;`;
const drawn: Record<Grain, string> = {
	wood: wood("xyz"),
	woodUp: wood("yzx"),
	woodIn: wood("zxy"),
	marble: /* glsl */ `
	vec3 at = celOn + celPiece * 2.7;
	vec3 bend = at + 0.36 * (vec3(celNoise(at * 3.1), celNoise(at * 3.1 + 7.0), celNoise(at * 3.1 + 19.0)) - 0.5);
	float wide = abs(celNoise(bend * 2.9) - 0.5);
	float fine = abs(celNoise(bend * 7.0 + 31.0) - 0.5);
	// (Where it is thinner than a pixel it is as much paler.)
	float thin = fwidth(bend.x + bend.z) * 3.0;
	float vein = max(smoothstep(0.042 + 0.4 * thin, 0.02, wide), 0.6 * smoothstep(0.034 + thin, 0.012, fine) / (1.0 + 26.0 * thin)) * celSeen(0.07);
	float cloud = smoothstep(0.44, 0.54, celNoise(at * 3.4 + 50.0));
	// (White has dark veins in it, and black has white ones.)
	float bright = step(0.2, diffuseColor.g);
	diffuseColor.rgb = mix(diffuseColor.rgb * (1.02 - 0.07 * cloud), mix(vec3(0.42, 0.41, 0.39), vec3(0.34, 0.35, 0.38), bright), vein * mix(0.42, 0.55, bright));`,
	granite: /* glsl */ `
	float grit = celNoise(celOn * 120.0);
	float coarse = celNoise(celOn * 52.0 + 9.0);
	diffuseColor.rgb *= 1.0 + 0.15 * smoothstep(0.6, 0.68, coarse) * celSeen(0.024) - 0.14 * smoothstep(0.42, 0.34, coarse) * celSeen(0.024) - 0.4 * smoothstep(0.7, 0.76, grit) * celSeen(0.012);`,
	clay: /* glsl */ `
	float cloud = celNoise(celOn * 5.0) * 0.6 + celNoise(celOn * 14.0) * 0.4;
	float hole = smoothstep(0.86, 0.9, celNoise(celOn * 85.0)) * celSeen(0.012);
	diffuseColor.rgb *= 1.03 - 0.08 * smoothstep(0.46, 0.56, cloud) - 0.2 * hole;`,
	// (Its folds: what looks far to a side is a little darker, whatever light falls on it.)
	cloth: /* glsl */ `
	float side = normalize(vNormal).x;
	diffuseColor.rgb *= 1.02 - 0.13 * smoothstep(0.24, 0.32, side) - 0.09 * smoothstep(0.52, 0.6, side) - 0.1 * smoothstep(-0.52, -0.6, side);`,
	glass: /* glsl */ `
	float level = smoothstep(0.6, 0.8, abs(celFace().y));
	// (Light goes over it in two stripes, and its edge is greener than all of it.)
	float across = fract((celOn.x + 0.55 * celOn.z) * 0.9 + 0.12);
	float stripe = max(smoothstep(0.36, 0.37, across) - smoothstep(0.5, 0.51, across), smoothstep(0.54, 0.55, across) - smoothstep(0.58, 0.59, across));
	diffuseColor.rgb = mix(diffuseColor.rgb * vec3(0.5, 0.72, 0.64), diffuseColor.rgb * (1.0 + 0.2 * stripe), level);
	diffuseColor.a = mix(0.8, diffuseColor.a + 0.24 * stripe, level);`,
	// (The gleam up a bar, on the side of the light.)
	metal: /* glsl */ `
	float side = normalize(vNormal).x;
	float bar = (smoothstep(-0.62, -0.56, side) - smoothstep(-0.3, -0.24, side)) * (1.0 - smoothstep(0.5, 0.7, abs(normalize(vNormal).y)));
	diffuseColor.rgb *= 1.0 + 0.45 * bar;`,
};

/** Has a material that is painted as on a cel show it. */
export function grained(
	shader: { vertexShader: string; fragmentShader: string },
	grain: Grain,
) {
	shader.vertexShader = shader.vertexShader
		.replace(
			"#include <common>",
			"#include <common>\nattribute float piece;\nvarying vec3 celOn;\nvarying float celPiece;",
		)
		.replace(
			"#include <begin_vertex>",
			"#include <begin_vertex>\ncelOn = position;\ncelPiece = piece;",
		);
	shader.fragmentShader = shader.fragmentShader
		.replace("#include <common>", `#include <common>\n${noise}`)
		.replace(
			"#include <color_fragment>",
			`#include <color_fragment>\n{${drawn[grain]}\n}`,
		);
}
/** What tells its program from another's. */
export const grainNumber = (grain: Grain) => grains.indexOf(grain) + 1;
