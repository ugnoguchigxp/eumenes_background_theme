/**
 * The light and the shade on whoever is on a stage, in GLSL that goes into three.js's own materials (./actors.ts).
 * All of it is in two steps, as they are drawn; how they look in themselves stays as it is.
 */
import { type IUniform, ShaderChunk } from "three";
import { shineGlsl } from "../parts/shine";
import { cueLightGlsl } from "../parts/stage-light";
import { shadowGlsl, type ShadowMap } from "../parts/sun-shadows";

/** What one stage does otherwise than another. */
export type Surroundings = {
	/** What tells their programs on this stage from those on another. */
	name: string;
	/** How the stage's map of the sun's shadows is read. */
	shadow: ShadowMap;
	/** Metres towards the sun from a place on somebody to where it is asked whether it lies in a shadow: beyond their own body, which throws a finer one by itself. */
	beyond: number;
	/** The colour of the ground round them, as a screen shows it at noon: it is thrown back on what looks down. */
	floor: readonly [number, number, number];
	/**
	 * What else there is of light that differs from place to place: GLSL that declares
	 * `vec3 stageLamps(vec3 at, inout vec3 light, out vec3 way)`, and its values. It gives the light of lamps that falls
	 * there, and where from: `way` is as long as 1 if it all comes from one side, and 0 if from everywhere alike. `light`
	 * is what there is besides, and may be made less or more.
	 */
	lamps?: { glsl: string; uniforms: Record<string, IUniform> };
};

const f = (n: number) => n.toFixed(3);

/** In a shadow of the stage's the body is so much darker than its own shade; the face is not. */
const DEEP = 0.2;
/** Where no sun falls: how much darker what looks away from the open sky is, how much brighter what looks to it. */
const FORM = { dark: 0.3, bright: 0.08 };
/** So much of that is seen on a face. */
const ON_FACE = 0.15;
/** Where there is little light a face has so much more of it that its skin is at least so bright (0 to 1), and no more than so many times as much. */
const READ = { least: 0.27, most: 2, shade: 0.7 };
/** How much of the ground's colour comes back on what looks straight down. */
const BACK = 0.3;
/** The edge of light on the side of the sun, or of a lamp. */
const EDGE = 0.4;
/** What is turned to a lamp, and what is turned away from it, for what a lamp gives from no side. */
const LAMP = { to: 1.9, off: 0.55 };
/** The same edge from a lamp, which is near: so much more of it. */
const NEAR = 3;

export const vertexHead = "varying vec3 vStage;\n#include <common>";
export const vertexBody = /* glsl */ `#include <project_vertex>
vStage = transpose(mat3(viewMatrix)) * (mvPosition.xyz - viewMatrix[3].xyz);`;

export const fragmentHead = ({
	shadow,
	beyond,
	lamps,
}: Surroundings) => /* glsl */ `varying vec3 vStage;
uniform vec3 uSunDir;
uniform vec3 uStageLit;
uniform vec3 uStageShade;
uniform vec3 uStageFloor;
/** The way that the shade's own light comes from. */
uniform vec3 uStageOpen;
/** The middle of their head and how large it is; 0: it is nobody's. */
uniform vec4 uStageHead;
/** How bright their skin is. */
uniform float uStageSkin;
uniform vec3 uFog;
uniform float uFogDistance;
uniform float uStageShaded;
uniform vec3 uStageLine;
${shadowGlsl(shadow, 5)}
/** How far a place is on their head: 1 on it, and 0 at the foot of the neck. */
float stageFace() {
	if (uStageHead.w <= 0.0) return 0.0;
	vec3 off = (vStage - uStageHead.xyz) / uStageHead.w;
	return (1.0 - smoothstep(1.3, 1.5, length(off))) * smoothstep(-1.45, -0.98, off.y);
}
/**
 * The way to the lamp of the sun as a face has it. A high one would draw the edge of its light across nose and mouth:
 * on a face it runs from the brow to the chin, or all of it is in shade.
 */
vec3 stageSun(vec3 way) {
	float face = stageFace();
	if (face <= 0.0) return way;
	vec3 low = way * mat3(viewMatrix) * vec3(1.0, 0.35, 1.0);
	return mix(way, mat3(viewMatrix) * low / max(length(low), 0.6), face);
}
/** How much of the sun something of the stage's keeps from here. On all of a head it is as on its middle: no edge of a shadow goes across a face. */
float stageShadow(float face) {
	vec3 off = uSunDir * ${beyond.toFixed(1)};
	vec3 here = onShadowMap(vStage + off);
	vec2 dx = dFdx(here.xy);
	vec2 dy = dFdy(here.xy);
	float dark = 0.0;
	if (face < 1.0) dark += (1.0 - face) * shadowThere(here, uSunDir, dx, dy);
	if (face > 0.0) dark += face * shadowThere(onShadowMap(uStageHead.xyz + off), uSunDir, vec2(0.0), vec2(0.0));
	return uStageShaded * uShadowStrength * dark;
}
${lamps?.glsl ?? "vec3 stageLamps(vec3 at, inout vec3 light, out vec3 way) { way = vec3(0.0); return vec3(0.0); }"}
${shineGlsl}
${cueLightGlsl}
/**
 * How much more light a face has than what is round it, for eyes and mouth to be made out: as much on all of it, so
 * that its own light and shade stay. What is brighter than the skin, such as grey hair, does without.
 */
float stageRead(float open, float bright) {
	// (It thins out down the neck: an edge would show there.)
	float on = uStageHead.w > 0.0 ? smoothstep(1.7, 0.95, distance(vStage, uStageHead.xyz) / uStageHead.w) : 0.0;
	if (on <= 0.0) return 1.0;
	vec3 way;
	vec3 light = uStageShade;
	vec3 lamps = stageLamps(uStageHead.xyz, light, way);
	float seen = uStageSkin * mix(${f(READ.shade)}, 1.0, open) * dot(light + lamps, vec3(0.21, 0.72, 0.07));
	float cueBoost = step(0.01, uCueCol.w * uCueSpot.w);
	float least = max(${f(READ.least)}, uCueCol.w * uCueSpot.w);
	float most = mix(${f(READ.most)}, 3.0, cueBoost);
	float much = clamp(least / max(seen, 1e-3), 1.0, most);
	return mix(1.0, much, on * smoothstep(2.0, 1.4, bright / max(uStageSkin, 1e-3)));
}
float stageDark;
#include <common>`;

export const shadowed = /* glsl */ `{
	stageDark = stageShadow(stageFace());
	reflectedLight.directDiffuse *= 1.0 - stageDark;
	reflectedLight.directSpecular *= 1.0 - stageDark;
}
#include <lights_fragment_end>`;

/** Has three.js's lamp of the sun fall as `stageSun` has it. */
export const sunned = (fragment: string) =>
	fragment
		.replace(
			"#include <lights_fragment_begin>",
			ShaderChunk.lights_fragment_begin,
		)
		.replace(
			SUN,
			`${SUN}\n\t\tdirectLight.direction = stageSun( directLight.direction );`,
		);
const SUN = "getDirectionalLightInfo( directionalLight, directLight );";

const step2 = (what: string, at: number) =>
	`smoothstep(${f(at - 0.06)}, ${f(at + 0.06)}, ${what})`;

/** What a lamp-lit material is given: its faces are known. */
const shaped = /* glsl */ `
	float open = smoothstep(0.5, 0.95, dot(outgoingLight, vec3(0.3, 0.6, 0.1)) / max(dot(diffuseColor.rgb, vec3(0.3, 0.6, 0.1)), 1e-3));
	float face = stageFace();
	vec3 n = normalize(normal * mat3(viewMatrix));
	vec3 light = mix(uStageShade, uStageLit, open);
	// Shade has a light and a dark side of its own.
	// (Sinews make a neck uneven: on it there is no edge between them.)
	float neck = uStageHead.w > 0.0 ? smoothstep(2.3, 1.7, distance(vStage, uStageHead.xyz) / uStageHead.w) : 0.0;
	float form = mix(${step2("dot(n, uStageOpen)", 0.12)}, smoothstep(-0.7, 0.9, dot(n, uStageOpen)), neck);
	light *= mix(1.0, mix(${f(1 - FORM.dark)}, ${f(1 + FORM.bright)}, form), max(1.0 - open, stageDark) * mix(1.0, ${f(ON_FACE)}, face));
	light *= 1.0 - ${f(DEEP)} * stageDark * (1.0 - face);
	light += ${f(BACK)} * smoothstep(0.1, -0.7, n.y) * uStageFloor * mix(uStageLit, uStageShade, stageDark);
	vec3 way;
	vec3 lamps = stageLamps(vStage, light, way);
	shineOn(vStage, light, lamps, way);
	vec3 eye = normalize(cameraPosition - vStage);
	vec3 extraRim;
	cueLightOn(vStage, n, eye, face, light, lamps, way, extraRim);
	float even = 1.0 - min(length(way), 1.0);
	vec3 to = way / max(length(way), 1e-4);
	light += lamps * mix(mix(mix(${f(LAMP.off)}, 1.0, 0.9 * face), ${f(LAMP.to)}, ${step2("dot(n, to)", 0.05)}), 1.0, even);
	light *= stageRead(open, dot(shown, vec3(0.21, 0.72, 0.07)));
	light = cueHeld(shown, light);
	// What the sun or a lamp strikes from behind has an edge of light on that side.
	float edge = smoothstep(0.62, 0.72, 1.0 - max(dot(n, eye), 0.0)) * ${f(EDGE)};
	vec3 round_ = uStageLit * (1.0 - 0.8 * stageDark) * smoothstep(-0.25, 0.6, dot(n, uSunDir)) * smoothstep(0.75, 0.0, dot(eye, uSunDir));
	round_ += ${f(NEAR)} * lamps * (1.0 - even) * smoothstep(-0.25, 0.6, dot(n, to)) * smoothstep(0.75, 0.0, dot(eye, to));
	shown = shown * light + edge * round_ * (0.35 + shown) + extraRim;`;
/** And one that three.js's lamps do not reach: eyes, and the line round everything. */
const flat = (line: boolean) => /* glsl */ `
	stageDark = stageShadow(stageFace());
	shown *= 1.0 - 0.28 * stageDark;
	${line ? "shown = mix(shown, uStageLine, uStageLine.r > 0.0 ? 0.16 : 0.0);" : ""}
	vec3 way;
	vec3 light = mix(uStageShade, uStageLit, 0.75 * (1.0 - stageDark));
	vec3 lamps = stageLamps(vStage, light, way);
	shineOn(vStage, light, lamps, way);
	vec3 extraRim;
	cueLightOn(vStage, vec3(0.0, 1.0, 0.0), normalize(cameraPosition - vStage), stageFace(), light, lamps, way, extraRim);
	shown *= light + lamps;`;
/**
 * Everything on the stage is reckoned as it shows on a screen (../parts/climate/glsl.ts), three.js's own
 * materials as light: here one goes over into the other. A face in the light takes the sun's colour, one in shade
 * the sky's. `lit`: three.js's lamps fall on it; `line`: it is the line round something.
 */
export const toned = (lit: boolean, line: boolean) => /* glsl */ `{
	vec3 shown = sRGBTransferOETF(vec4(clamp(gl_FragColor.rgb, 0.0, 4.0), 1.0)).rgb;
	${lit ? shaped : flat(line)}
	float air = uStageShaded * (1.0 - exp(-pow(distance(cameraPosition, vStage) / uFogDistance, 1.15)));
	gl_FragColor.rgb = mix(shown, uFog, air);
}`;
