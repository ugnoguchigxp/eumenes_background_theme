/** A part's own props (../../../src/parts/town/prop-glsl.ts), painted a grey green where the placer's paint shows. */
import { CanvasTexture, Color, LinearMipmapLinearFilter } from "three";
import { streetLight } from "../../../src/parts/town/light-glsl";
import { drawPropArt } from "../../../src/parts/town/prop-art";
import {
	propFragment,
	propSkin,
	unevenGlsl,
} from "../../../src/parts/town/prop-glsl";
import { swapped } from "../../../src/parts/town/swapped";
import { grimeTexture } from "../../../src/parts/town/town";
import type { Skin } from "../skin";

const varyings = /* glsl */ `
varying vec3 vWorld;
varying vec3 vOwn;
varying vec3 vPlain;
varying vec3 vFace;
varying vec4 vPaint;
varying vec3 vTint;
varying vec4 vLook;
flat varying int vStuff;
varying vec2 vMiddle;
varying vec2 vAside;
`;
const vertexHead = /* glsl */ `
attribute vec4 aPaint;
attribute vec4 aLook;
${varyings}`;
/** (It stands at the middle of the world.) */
const vertexBody = /* glsl */ `
	vWorld = vOwn = position;
	vPlain = vFace = normal;
	vPaint = aPaint;
	vTint = vec3(0.45, 0.47, 0.44);
	vStuff = int(aLook.x + 0.01);
	vLook = vec4((aLook.x - float(vStuff)) * 16.0 / 15.0, aLook.y, 0.0, aLook.w);
	vMiddle = vec2(3.0, 1.0);
	vAside = position.xz;
`;
const fragmentHead = /* glsl */ `
${varyings}
uniform sampler2D uGrime;
uniform sampler2D uArt;
uniform vec3 uEvergreen;
${unevenGlsl}
Skin skinned() {
	vec3 plain = normalize(vPlain);
	vec3 face = plain;
	vec3 view = plain;
	float h = vOwn.y;
	float fine = 1.0;
	float close = 1.0;
${propSkin}
	return Skin(own, face, mix(0.16, 1.0, open), rough, metal, own * vLook.x, 1.0);
}
`;

/** A street with a white light from all sides, and nothing in it that a shining face could show. */
const white = /* glsl */ `
varying vec3 vWorld;
uniform sampler2D uGrime;
uniform vec3 uEvergreen;
const vec3 uSunDir = vec3(0.0, 1.0, 0.0);
const vec3 uSunlight = vec3(0.0);
const vec3 uFill = vec3(0.0);
const vec3 uHaze = vec3(0.0);
const float uWet = 0.0;
const vec3 lampColour = vec3(0.0);
float indoors = 0.0;
float lampsOn() { return 0.0; }
float lampRow(vec4 here) { return 0.0; }
float groundAt(float s, float u) { return 0.0; }
float indoorsAt(float s, float h) { return 0.0; }
float overRoofs(float s, float u, float h, vec2 way) { return 0.0; }
float shadowAt(vec3 world, vec3 n) { return 0.0; }
vec2 wayAt(float s) { return vec2(1.0, 0.0); }
vec3 airThere() { return vec3(0.0); }
vec3 skyAt(vec3 ray) { return vec3(0.0); }
vec3 wallLight(float side, float s, float h, float lod) { return vec3(0.0); }
vec3 lightAt(float s, float u, float h, vec3 n) { return vec3(1.0); }
vec3 snowed(vec3 colour, vec3 light, vec3 n, float s) { return colour; }
vec3 hazed(vec3 colour, float dist) { return colour; }
vec4 sectionAt(float s) { return vec4(3.0, 3.0, 0.0, 9.0); }
vec4 coverAt(float s) { return vec4(0.0); }
`;
const whole = [
	[streetLight, white],
	["float fine = 1.0 - smoothstep(7.0, 20.0, dist);", "float fine = 1.0;"],
	["float close = 1.0 - smoothstep(2.5, 8.0, dist);", "float close = 1.0;"],
].reduce((text, [part, by]) => swapped(text, part!, by!), propFragment);
const wholeOf = /* glsl */ `
vec3 wholeOf(vec3 colour, vec3 made, vec3 glow) {
	float lamp = clamp(glow.g / max(colour.g, 0.01), 0.0, 1.0);
	return mix(colour * made.r * (1.0 - 0.72 * made.b), colour * 0.55, lamp * 0.45);
}
`;

export const prop = (): Skin => ({
	vertexHead,
	vertexBody,
	fragmentHead,
	uniforms: () => {
		const art = new CanvasTexture(drawPropArt());
		art.minFilter = LinearMipmapLinearFilter;
		return {
			uGrime: { value: grimeTexture() },
			uArt: { value: art },
			uEvergreen: { value: new Color(0.3, 0.38, 0.24) },
		};
	},
	whole,
	wholeOf,
});
