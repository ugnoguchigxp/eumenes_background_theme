/** What the shaders of every room on a stage (./room.ts) have in common. */
import { skinVertex } from "../parts/household/skin-glsl";

type V = readonly [x: number, y: number, z: number];
const vec = (v: V) => `vec3(${v.map((c) => c.toFixed(3)).join(", ")})`;
/** A call for the light of an opening, its corners going round clockwise as one in the room sees them. */
export const opening = (a: V, b: V, c: V, d: V) =>
	`quad(at, n, ${[a, b, c, d].map(vec).join(", ")})`;
/** `quad(at, n, a, b, c, d)`: how much of what a face at a place could see at most those four corners take up, 0 to 1. (Lambert's sum over its sides.) */
export const quadGlsl = /* glsl */ `
float edge_(vec3 n, vec3 a, vec3 b) {
	vec3 across = cross(a, b);
	float size = length(across);
	return size < 1e-5 ? 0.0 : acos(clamp(dot(a, b), -0.9999, 0.9999)) * dot(n, across / size);
}
float quad(vec3 at, vec3 n, vec3 a, vec3 b, vec3 c, vec3 d) {
	a = normalize(a - at);
	b = normalize(b - at);
	c = normalize(c - at);
	d = normalize(d - at);
	return max(0.0, (edge_(n, a, b) + edge_(n, b, c) + edge_(n, c, d) + edge_(n, d, a)) * 0.159155);
}
`;

export const roomVertex = /* glsl */ `
attribute vec4 aNormal;
varying vec3 vAt;
varying vec4 vFace;
${skinVertex}
void main() {
	skinned();
	vFace = aNormal;
	vec4 world = modelMatrix * vec4(position, 1.0);
	vAt = world.xyz;
	gl_Position = projectionMatrix * viewMatrix * world;
}
`;

/** What light comes to for the screen. */
export const shownGlsl = /* glsl */ `
uniform float uExposure;
vec3 shown(vec3 c) {
	c *= uExposure;
	c = mix(vec3(dot(c, vec3(0.2126, 0.7152, 0.0722))), c, 0.92);
	// (What is bright goes over softly.)
	c = c / (1.0 + 0.22 * c);
	return pow(max(c * 1.1, vec3(0.0)), vec3(1.0 / 2.2));
}
`;

/** The light out of doors, as `landLight` (../parts/climate/glsl.ts) wants it. */
export const outGlsl = /* glsl */ `
uniform vec3 uSunDir;
uniform vec3 uSunColour;
uniform float uSunStrength;
uniform vec3 uSkyAmbient;
uniform vec3 uGroundAmbient;
/** How wet it is out there, and how far snow covers the ground. */
uniform float uWet;
uniform float uCover;
`;

export const skyVertex = /* glsl */ `
uniform mat4 uUnproject;
varying vec3 vRay;
void main() {
	vec4 far = uUnproject * vec4(position.xy, 1.0, 1.0);
	vRay = far.xyz / far.w;
	gl_Position = vec4(position.xy, 1.0, 1.0);
}
`;
